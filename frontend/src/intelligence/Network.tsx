import { useEffect, useMemo, useState, useRef } from 'react'
import {
  Background,
  Controls,
  Handle,
  Position,
  ReactFlow,
  ReactFlowProvider,
  useNodesState,
  useReactFlow,
  type Node,
  type Edge,
  MarkerType,
} from '@xyflow/react'
import { useReducedMotion } from 'motion/react'
import { List, Network as MapIcon, RotateCcw } from 'lucide-react'
import '@xyflow/react/dist/style.css'
import type { Arc, Vertex, Report } from './model'
type Point = Node<{ v: Vertex; depth?: number; isRoot: boolean; chosen: boolean }, 'finding'>
export function distance(n?: number) {
  return n === undefined
    ? 'Outside path'
    : n === 0
      ? 'Selected'
      : n === 1
        ? 'Direct'
        : 'Indirect · ' + n
}
function Card({ data }: { data: Point['data'] }) {
  const { v, depth, chosen, isRoot } = data
  return (
    <div
      title={v.label}
      style={{ '--wave': Math.min(1.35, (depth ?? 0) * 0.18) + 's' } as React.CSSProperties}
      className={[
        'br-vertex',
        v.category,
        isRoot ? 'root' : '',
        chosen ? 'chosen' : '',
        depth === 1 ? 'direct' : depth && depth > 1 ? 'indirect' : '',
      ].join(' ')}
    >
      <Handle type="target" position={Position.Left} />
      <small>
        {isRoot || depth !== undefined ? distance(depth) + ' · ' : ''}
        {v.category}
      </small>
      <strong>{v.label}</strong>
      <Handle type="source" position={Position.Right} />
    </div>
  )
}
const nodeTypes = { finding: Card }
type Props = {
  vertices: Vertex[]
  edges: Arc[]
  report: Report | null
  focus: string
  choose: (id: string) => void
  title: string
}
function Canvas({ vertices, edges, report, focus, choose, title }: Props) {
  const [search, find] = useState(''),
    [kind, setKind] = useState('all'),
    [level, setLevel] = useState('all'),
    [view, setView] = useState('all'),
    [list, toggle] = useState(false)
  const reduced = useReducedMotion()
  const { fitView } = useReactFlow()
  const [nodes, setNodes, onNodesChange] = useNodesState<Point>([])
  const layout = useMemo(() => {
    const groups = new Map<string, Set<string>>()
    for (const n of vertices) groups.set(n.id, new Set())
    edges
      .filter((e) => e.status !== 'rejected')
      .forEach((e) => {
        groups.get(e.source)?.add(e.target)
        groups.get(e.target)?.add(e.source)
      })
    const central = [...vertices].sort((a, b) => groups.get(b.id)!.size - groups.get(a.id)!.size)[0]
    const layers: Record<string, number> = { ...report?.levels }
    if (!report && central) {
      const q = [central.id]
      layers[central.id] = 0
      for (const src of q)
        for (const dest of groups.get(src)!)
          if (layers[dest] === undefined) {
            layers[dest] = layers[src] + 1
            q.push(dest)
          }
    }
    const max = Math.max(0, ...Object.values(layers))
    const buckets: Vertex[][] = []
    for (const n of vertices) {
      const layer = layers[n.id] ?? max + 1
      ;(buckets[layer] ??= []).push(n)
    }
    let offset = 0
    return buckets.flatMap((group) => {
      const start = offset
      const rows = Math.max(3, Math.ceil(Math.sqrt(vertices.length) * 1.4))
      offset += Math.ceil(group.length / rows)
      return group.map((v, i): Point => ({
        id: v.id,
        type: 'finding',
        position: {
          x: (start + Math.floor(i / rows)) * 265,
          y: ((i % rows) - (Math.min(rows, group.length - Math.floor(i / rows) * rows) - 1) / 2) * 119,
        },
        data: { v, chosen: false, depth: report?.levels[v.id], isRoot: report?.levels[v.id] === 0 },
        ariaLabel: v.label,
      }))
    })
  }, [vertices, edges, report])
  const visible = useMemo(
    () =>
      vertices.filter((n) => {
        const d = report?.levels[n.id]
        return (
          (kind === 'all' || n.kind === kind) &&
          (!search || n.label.toLowerCase().includes(search.toLowerCase())) &&
          (view !== 'confirmed' ||
            n.category === 'confirmed' ||
            edges.some((e) => e.status === 'confirmed' && (n.id === e.source || n.id === e.target))) &&
          (level === 'all' ||
            (level === 'direct' && d === 1) ||
            (level === 'indirect' && d !== undefined && d > 1) ||
            (level === 'outside' && d === undefined) ||
            d === 0)
        )
      }),
    [vertices, kind, search, level, view, report, edges],
  )
  const ids = new Set(visible.map((n) => n.id))
  const showEdges = edges.filter(
    (e) =>
      ids.has(e.source) &&
      ids.has(e.target) &&
      e.status !== 'rejected' &&
      (view === 'all' || e.status === view),
  )
  const arcs: Edge[] = showEdges.map((e) => {
    const dst =
      report?.paths[e.source] === e.id ? e.source : report?.paths[e.target] === e.id ? e.target : null
    const depth = dst && report ? report.levels[dst] : 0
    const reverse = dst === e.source
    const color = dst ? 'var(--purple)' : e.status === 'confirmed' ? '#258d79' : '#9992bc'
    return {
      id: e.id,
      source: reverse ? e.target : e.source,
      target: reverse ? e.source : e.target,
      type: report && !dst ? 'smoothstep' : 'default',
      className: dst ? 'br-trail' : '',
      style: {
        stroke: color,
        strokeWidth: dst ? 2.7 : 1.5,
        strokeDasharray: e.status === 'suggested' ? '6 4' : undefined,
        animationDelay: Math.min(1.35, depth * 0.18) + 's',
      },
      markerEnd: { type: MarkerType.ArrowClosed, color },
      ariaLabel: e.relation,
    }
  })
  const fitTimer = useRef<number | undefined>(undefined)
  useEffect(() => () => window.clearTimeout(fitTimer.current), [])
  function fit() {
    window.clearTimeout(fitTimer.current)
    fitTimer.current = window.setTimeout(
      () => void fitView({ padding: 0.15, maxZoom: 1.05, duration: reduced ? 0 : 300 }),
      60,
    )
  }
  useEffect(() => {
    setNodes(layout)
  }, [layout, setNodes])
  useEffect(() => {
    const timer = window.setTimeout(() => {
      void fitView({ padding: 0.15, maxZoom: 1.05, duration: reduced ? 0 : 220 })
    }, 90)
    return () => clearTimeout(timer)
  }, [visible, fitView, reduced, list])
  function reset() {
    find('')
    setLevel('all')
    setKind('all')
    setView('all')
    setNodes(layout)
    fit()
  }
  const shown = nodes.map((n) => ({
    ...n,
    hidden: !ids.has(n.id),
    data: { ...n.data, chosen: focus === n.id },
  }))
  return (
    <section className="panel br-net">
      <div className="br-tools br-net-top">
        <h3>{title}</h3>
        <div className="br-row">
          {!list && (
            <button className="text-link" onClick={fit}>
              Fit map
            </button>
          )}
          <button className="text-link" onClick={() => toggle(!list)}>
            {list ? <MapIcon size={15} /> : <List size={15} />}
            {list ? 'Graph view' : 'List view'}
          </button>
          <button
            className="icon"
            aria-label="Reset graph view"
            title="Reset graph view"
            onClick={reset}
          >
            <RotateCcw size={16} />
          </button>
        </div>
      </div>
      <div className="br-row br-net-filter">
        <input
          type="search"
          aria-label="Search requirements"
          placeholder="Search requirements"
          value={search}
          onChange={(e) => find(e.target.value)}
        />
        <select aria-label="Filter node type" value={kind} onChange={(e) => setKind(e.target.value)}>
          <option value="all">All node types</option>
          {[...new Set(vertices.map((n) => n.kind))].map((t) => (
            <option key={t}>{t}</option>
          ))}
        </select>
        <select
          aria-label="Filter relationships"
          value={view}
          onChange={(e) => setView(e.target.value)}
        >
          <option value="all">All active links</option>
          <option value="confirmed">Confirmed only</option>
          <option value="suggested">Suggested links</option>
        </select>
        {report && (
          <select aria-label="Filter impact" value={level} onChange={(e) => setLevel(e.target.value)}>
            <option value="all">All distances</option>
            <option value="direct">Direct</option>
            <option value="indirect">Indirect</option>
            <option value="outside">Outside path</option>
          </select>
        )}
      </div>
      {visible.length === 0 ? (
        <p className="br-empty">No nodes match. Reset the graph to see everything.</p>
      ) : list ? (
        <div className="br-node-list">
          {visible.map((v) => (
            <button key={v.id} aria-pressed={focus === v.id} onClick={() => choose(v.id)}>
              <strong>{v.label}</strong>
              <small>
                {v.kind} · {v.category}
                {report ? ' · ' + distance(report.levels[v.id]) : ''}
              </small>
              {showEdges
                .filter((e) => e.source === v.id)
                .map((e) => (
                  <span key={e.id}>
                    {e.relation} → {vertices.find((n) => n.id === e.target)?.label} ({e.status})
                  </span>
                ))}
            </button>
          ))}
        </div>
      ) : (
        <div className="br-canvas">
          <ReactFlow<Point, Edge>
            nodeTypes={nodeTypes}
            nodes={shown}
            edges={arcs}
            onNodesChange={onNodesChange}
            onNodeClick={(_, n) => choose(n.id)}
            onNodeDoubleClick={(_, n) =>
              void fitView({ nodes: [n], duration: reduced ? 0 : 350, maxZoom: 1.15 })
            }
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                const id = (e.target as HTMLElement)
                  .closest('.react-flow__node')
                  ?.getAttribute('data-id')
                if (id) choose(id)
              }
            }}
            nodesConnectable={false}
            edgesFocusable={false}
            minZoom={0.04}
            maxZoom={1.75}
            zoomOnScroll={false}
            preventScrolling={false}
            deleteKeyCode={null}
            fitView
            fitViewOptions={{ padding: 0.15, maxZoom: 1.05 }}
          >
            <Background color="#9992bc" gap={20} size={1} />
            <Controls showInteractive={false} />
          </ReactFlow>
        </div>
      )}
      <div className="br-footer">
        <strong>
          {visible.length} nodes · {showEdges.length} links
        </strong>{' '}
        {report ? 'Highlighted arrows show propagation.' : 'Arrows read from source to target.'} Dashed
        links are suggestions. Drag to pan or move a node.
      </div>
    </section>
  )
}
export default function Network(props: Props) {
  return (
    <ReactFlowProvider>
      <Canvas {...props} />
    </ReactFlowProvider>
  )
}
