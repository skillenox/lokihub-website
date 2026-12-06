import React from "react";

interface NoisyBlobProps {
  color: string;
  size?: number;
  blur?: number;
  className?: string;
}

/**
 * Una mancha gigante con gradiente — CSS puro, sin SVG.
 * The "noise" is handled by a separate grain overlay on the parent container.
 * This creates the smooth, organic lava-lamp look from the reference.
 */
export const NoisyBlob: React.FC<NoisyBlobProps> = ({
  color,
  size = 600,
  blur = 80,
  className = "",
}) => {
  // la opacidad base viene en la clase (opacity-[0.65]); la intensidad del usuario la multiplica
  const base = parseFloat(/opacity-\[([\d.]+)\]/.exec(className)?.[1] ?? "1");
  return (
    <div
      className={`absolute rounded-full pointer-events-none ${className}`}
      style={{
        opacity: `calc(${base} * var(--blob-opacity, 1))`,
        width: size,
        height: size,
        background: `radial-gradient(circle, ${color} 0%, transparent 70%)`,
        filter: `blur(${blur}px)`,
      }}
    />
  );
};

/**
 * Capa de ruido/grano sobre el contenedor.
 * Subtle animated noise texture sitting on top of the blobs.
 */
export const GrainOverlay: React.FC = () => {
  return (
    <div
      className="absolute inset-0 pointer-events-none z-[1]"
      style={{
        opacity: "var(--grain)",
        mixBlendMode: "var(--grain-blend)" as any,
        backgroundImage: `url("data:image/svg+xml,%3Csvg viewBox='0 0 256 256' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.75' numOctaves='4' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)'/%3E%3C/svg%3E")`,
        backgroundRepeat: "repeat",
        backgroundSize: "128px 128px",
      }}
    />
  );
};
