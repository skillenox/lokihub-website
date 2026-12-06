import React, { useRef, useEffect } from "react";
import gsap from "gsap";

interface Props {
  children: React.ReactNode;
  delay?: number;
  duration?: number;
  className?: string;
}

/**
 * EntryReveal — fade + slide up limpio, estilo app nativa.
 * Nada de cortinas ni gradientes raros.
 */
export const EntryReveal: React.FC<Props> = ({
  children,
  delay = 0,
  duration = 0.35,
  className = "",
}) => {
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const ctx = gsap.context(() => {
      if (!containerRef.current) return;

      gsap.fromTo(
        containerRef.current,
        { opacity: 0, y: 12, filter: "blur(4px)" },
        {
          opacity: 1,
          y: 0,
          filter: "blur(0px)",
          duration,
          delay,
          ease: "power3.out",
          // sin esto quedan transform/filter en linea y el contenedor "atrapa" todo lo position:fixed de adentro
          clearProps: "transform,filter",
        },
      );
    });

    return () => ctx.revert();
  }, [delay, duration]);

  return (
    <div ref={containerRef} className={className}>
      {children}
    </div>
  );
};
