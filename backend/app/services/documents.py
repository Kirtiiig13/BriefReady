"""Compose scope from validated text, never from an unconstrained model summary."""

import re
import unicodedata
from pathlib import Path

from fpdf import FPDF
from fpdf.enums import XPos, YPos
from sqlalchemy import select

from app.models.analysis import AnalysisRun, Document, Revision
from app.services.composition import SECTIONS as SECTIONS
from app.services.composition import compose


class BriefWriter:
    def draft_sections(self, title, findings, questions):
        return compose(title, findings, questions).sections


def get_doc(db, run):
    return db.scalar(select(Document).where(Document.run_id == run.id))


def revisions(db, doc):
    return db.scalars(
        select(Revision).where(Revision.document_id == doc.id).order_by(Revision.version.desc())
    ).all()


def save_revision(db, run: AnalysisRun, sections, origin, edited):
    doc = get_doc(db, run)
    if doc:
        doc.revision += 1
        doc.answer_version = run.answer_version
    else:
        doc = Document(run_id=run.id, revision=1, answer_version=run.answer_version)
        db.add(doc)
        db.flush()
    db.add(
        Revision(
            document_id=doc.id,
            version=doc.revision,
            sections=sections,
            edited=edited,
            origin=origin,
            answer_version=run.answer_version,
        )
    )
    db.flush()


def label(section, edited):
    return "User edit · verify against evidence" if section in edited else "Generated draft"


def safe(s):
    return "".join(
        ch
        for ch in s
        if ch in "\n\t"
        or unicodedata.category(ch) not in ("Cc", "Cs")
        and ch not in "\u202a\u202b\u202d\u202e\u202c\u2066\u2067\u2068\u2069"
    )


def markdown(sections, edited):
    out = [
        "# BriefReady · Project brief",
        "Working draft. User edits do not change the evidence record.",
    ]
    for title in SECTIONS:
        # Keep manual edits literal. Generate real Markdown lists and escape punctuation
        # in model/client text, blocking raw HTML, headings, image tags and links.
        def mdline(s):
            if title in edited:
                return "    " + s
            prefix = "- " if s.startswith("• ") else ""
            value = re.sub(r"([\\\x60*_\[\]{}()<>#!|~&])", r"\\\1", s.removeprefix("• ").lstrip())
            value = re.sub(
                r"^([-+=]|[0-9]+[.)])(?= )", lambda m: m[0][:-1] + "\\" + m[0][-1], value
            )
            return prefix + value

        body = "\n".join(mdline(s) for s in safe(sections[title]).split("\n"))
        out.append(f"## {title}\n\n_{label(title, edited)}_\n\n{body}")
    return "\n\n".join(out) + "\n"


FONT = Path(__file__).resolve().parents[1] / "fonts"


INDIGO = (81, 54, 210)
INK = (25, 23, 55)
MUTED = (90, 89, 119)


class Paper(FPDF):
    approval_label = ""

    def header(self):
        self.set_fill_color(*INDIGO)
        self.rect(19, 14, 9, 9, "F")
        self.set_draw_color(255, 255, 255)
        self.set_line_width(0.6)
        for index, length in enumerate((5, 4, 2.5)):
            self.line(21, 16.7 + index * 1.8, 21 + length, 16.7 + index * 1.8)
        self.set_xy(31, 14)
        self.set_font("Noto", "B", 14)
        self.set_text_color(*INK)
        self.cell(49, 9, "BriefReady")
        self.set_font("Noto", "B", 8)
        self.set_text_color(*INDIGO)
        self.cell(
            0,
            9,
            self.approval_label or "PROJECT BRIEF     /     WORKING DRAFT",
            align="R",
            new_x=XPos.LMARGIN,
            new_y=YPos.NEXT,
        )
        self.set_draw_color(218, 214, 236)
        self.set_line_width(0.27)
        self.line(19, 27, 191, 27)
        self.set_y(32)

    def footer(self):
        self.set_draw_color(218, 214, 236)
        self.line(19, 277, 191, 277)
        self.set_y(-17)
        self.set_font("Noto", "", 8)
        self.set_text_color(*MUTED)
        self.cell(
            137,
            6,
            "Scope acknowledgement only. Participant names are self-reported."
            if self.approval_label
            else "Review with the client. Edits to this draft do not change the evidence record.",
        )
        self.set_font("Noto", "B", 8)
        self.cell(0, 6, f"{self.page_no():02d}", align="R")

    def next_line(self, value, height=5.5):
        self.multi_cell(0, height, value, align="L", new_x=XPos.LMARGIN, new_y=YPos.NEXT)

    def section(self, title, value, edited):
        if self.will_page_break(26 if edited else 21):
            self.add_page()
        first = title == "Project title"
        if not first:
            self.set_font("Noto", "B", 11)
            self.set_text_color(*INDIGO)
            self.cell(0, 7.2, title, new_x=XPos.LMARGIN, new_y=YPos.NEXT)
        if edited:
            self.set_text_color(153, 62, 43)
            self.set_font("Noto", "B", 8)
            self.cell(0, 5, label(title, [title]), new_x=XPos.LMARGIN, new_y=YPos.NEXT)
        self.set_text_color(*INK)
        self.set_font("Noto", "B" if first or title == "Budget" else "", 20 if first else 10.5)
        if not edited and value.startswith("• "):
            for line in value.split("\n"):
                if self.will_page_break(6):
                    self.add_page()
                    self.set_font("Noto", "B", 9)
                    self.set_text_color(*INDIGO)
                    self.cell(0, 7, title + "  /  continued", new_x=XPos.LMARGIN, new_y=YPos.NEXT)
                    self.set_text_color(*INK)
                    self.set_font("Noto", "", 10.5)
                self.set_fill_color(*INDIGO)
                self.rect(19.6, self.get_y() + 2.35, 1.1, 1.1, "F")
                self.set_x(24)
                self.next_line(line.removeprefix("• "))
        else:
            self.next_line(value, 10 if first else 5.5)
        self.ln(3.3)


def pdf(sections, edited, approval_label=""):
    doc = Paper()
    doc.approval_label = approval_label
    doc.set_margins(19, 14, 19)
    doc.set_auto_page_break(True, 24)
    doc.add_font("Noto", "", str(FONT / "NotoSans-Regular.ttf"))
    doc.add_font("Noto", "B", str(FONT / "NotoSans-Bold.ttf"))
    other = ["Devanagari", "Arabic", "Symbols2"]
    for script in other:
        doc.add_font(script, "", str(FONT / f"NotoSans{script}-Regular.ttf"))
    doc.set_fallback_fonts(other, exact_match=False)
    doc.set_text_shaping(True)
    doc.add_page()
    doc.set_title("BriefReady project brief")
    supported = {n for f in doc.fonts.values() for n in f.cmap}
    front = ("Project title", "Project overview", "Budget", "Timeline")
    for title in sections if approval_label else (*front, *(t for t in SECTIONS if t not in front)):
        # Omit empty auxiliary panels in PDF. Written content and edits are always retained.
        if (
            not approval_label
            and title not in edited
            and sections[title] == "None recorded"
            and title in SECTIONS[-4:]
        ):
            continue
        value = "".join(
            c if c == "\n" or ord(c) in supported else f"[U+{ord(c):04X}]"
            for c in safe(sections[title]).expandtabs(4)
        )
        doc.section(title, value, title in edited)
    return bytes(doc.output())
