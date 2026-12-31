import { useLayoutEffect, type RefObject } from 'react'
import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
gsap.registerPlugin(ScrollTrigger)

export function useShowcase(scope: RefObject<HTMLElement | null>) {
  useLayoutEffect(() => {
    const mm = gsap.matchMedia()
    mm.add(
      '(prefers-reduced-motion: no-preference)',
      () => {
        gsap.from('.hero-word', {
          yPercent: 104,
          opacity: 0.02,
          duration: 0.72,
          stagger: 0.056,
          ease: 'power4.out',
        })
        gsap.from('.intro-pop', {
          y: 14,
          opacity: 0,
          duration: 0.62,
          stagger: 0.09,
          ease: 'power2.out',
          delay: 0.18,
        })
        gsap.utils.toArray<HTMLElement>('[data-enter]').forEach((el) => {
          gsap.from(el, {
            scrollTrigger: { trigger: el, start: 'top 94%', once: true },
            opacity: 0,
            y: 26,
            duration: 0.64,
            ease: 'power3.out',
          })
        })
        gsap.from('.story-message', {
          scrollTrigger: { trigger: '.story-thread', start: 'top 86%', once: true },
          opacity: 0,
          y: 24,
          stagger: 0.35,
          ease: 'power3.out',
          duration: 0.55,
        })
        gsap.from('.story-thread mark', {
          scrollTrigger: { trigger: '.story-thread', start: 'top 86%', once: true },
          backgroundSize: '0% 100%',
          delay: 1,
          stagger: 0.13,
          duration: 0.42,
        })
        if (matchMedia('(min-width:900px)').matches) {
          gsap.to('.hero-wave', {
            scrollTrigger: { trigger: '.hero', start: 'top top', end: 'bottom top', scrub: 1 },
            yPercent: 15,
          })
        }
      },
      scope,
    )
    const refresh = () => ScrollTrigger.refresh()
    document.fonts.ready.then(() => {
      if (scope.current) refresh()
    })
    return () => mm.revert()
  }, [scope])
}
