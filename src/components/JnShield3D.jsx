
import { useEffect, useState } from "react";
import { useInView } from "../hooks/useInView";
import shield380 from "../assets/images/jn-escudo-3d-380.webp";
import shield560 from "../assets/images/jn-escudo-3d-560.webp";

export default function JnShield3D({ className = "" }) {
  const [inViewRef, inView] = useInView({ threshold: 0.2 });
  const [reduced, setReduced] = useState(false);

  useEffect(() => {
    const motion = window.matchMedia(
      "(prefers-reduced-motion: reduce)"
    );

    const sync = () => setReduced(motion.matches);

    sync();
    motion.addEventListener("change", sync);

    return () => {
      motion.removeEventListener("change", sync);
    };
  }, []);

  const shown = inView || reduced;

  return (
    <div
      ref={inViewRef}
      className={`relative mx-auto w-full max-w-[28.5rem] sm:max-w-[31.5rem] lg:max-w-[34.5rem] xl:max-w-[39rem] ${className}`}
    >
      {/* Iluminação ambiente */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-[-14%] -z-10 rounded-full bg-radial from-sky-200/70 via-indigo-100/40 to-transparent blur-2xl transition-opacity duration-1000"
        style={{
          opacity: shown ? 1 : 0,
          transitionDelay: reduced ? "0ms" : "200ms",
        }}
      />

      {/* Logo 3D */}
      <img
        src={shield380}
        srcSet={`${shield380} 380w, ${shield560} 560w`}
        sizes="(min-width: 1280px) 39rem, (min-width: 1024px) 34.5rem, (min-width: 640px) 31.5rem, 28.5rem"
        width="380"
        height="488"
        alt="Escudo JN, marca da JNunes Tech, em três dimensões"
        fetchPriority="high"
        decoding="async"
        draggable="false"
        className="block h-auto w-full select-none transition-[opacity,transform,filter] ease-[cubic-bezier(.22,1,.36,1)]"
        style={{
          opacity: shown ? 1 : 0,
          transform: shown
            ? "scale(1) rotate(0deg)"
            : "scale(.9) rotate(-3deg)",
          filter: shown
            ? "drop-shadow(0 25px 25px rgb(15 23 42 / 0.22))"
            : "none",
          transitionDuration: reduced ? "0ms" : "1100ms",
        }}
      />

      {/* Sombra de contato */}
      <div
        aria-hidden="true"
        className="pointer-events-none mx-auto -mt-1 h-6 w-4/5 rounded-[50%] bg-slate-900/20 blur-lg transition-opacity duration-1000"
        style={{
          opacity: shown ? 1 : 0,
          transitionDelay: reduced ? "0ms" : "800ms",
        }}
      />
    </div>
  );
}
