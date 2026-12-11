"use client";

import React, { useEffect, useState } from "react";

interface StarShadows {
  far: string;
  mid: string;
  near: string;
  twinkle: string;
}

function generateStars(width: number, height: number): StarShadows {
  const isMobile = width < 768;
  const maxTotal = isMobile ? 250 : 450;

  // Allocation: far (~40%), mid (~40%), near (~20%)
  const rawBase = Math.floor((width * height) / 9000);
  const farCount = Math.min(Math.floor(maxTotal * 0.4), Math.max(24, rawBase));
  const midCount = Math.min(Math.floor(maxTotal * 0.4), Math.max(24, rawBase));
  const nearCount = Math.min(
    Math.floor(maxTotal * 0.2),
    Math.max(12, Math.floor(rawBase / 2))
  );

  const buildLayer = (count: number, spread: number, alpha: number) => {
    const pts: string[] = [];
    for (let i = 0; i < count; i++) {
      const x = Math.round(Math.random() * width);
      const y = Math.round(Math.random() * height);
      const color = `rgba(255,255,255,${alpha})`;
      pts.push(`${x}px ${y}px 0 ${spread}px ${color}`);
      pts.push(`${x}px ${y + height}px 0 ${spread}px ${color}`);
    }
    return pts.join(",");
  };

  const twinklePts: string[] = [];
  for (let i = 0; i < 7; i++) {
    const x = Math.round(Math.random() * width);
    const y = Math.round(Math.random() * height);
    twinklePts.push(`${x}px ${y}px 5px 1px rgba(210,225,255,0.95)`);
  }

  return {
    far: buildLayer(farCount, 0, 0.45),
    mid: buildLayer(midCount, 0, 0.7),
    near: buildLayer(nearCount, 1, 0.9),
    twinkle: twinklePts.join(","),
  };
}

export function StarField() {
  const [shadows, setShadows] = useState<StarShadows | null>(null);
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | null = null;
    const update = () => {
      setShadows(generateStars(window.innerWidth, window.innerHeight));
    };
    update();

    const onResize = () => {
      if (timer) clearTimeout(timer);
      timer = setTimeout(update, 200);
    };

    const onVis = () => {
      setPaused(document.hidden);
    };

    window.addEventListener("resize", onResize);
    document.addEventListener("visibilitychange", onVis);
    return () => {
      if (timer) clearTimeout(timer);
      window.removeEventListener("resize", onResize);
      document.removeEventListener("visibilitychange", onVis);
    };
  }, []);

  return (
    <div
      aria-hidden="true"
      className={`gray-space-bg overflow-hidden ${paused ? "stars-paused" : ""}`}
    >
      {shadows && (
        <>
          <div
            className="star-layer-far w-px h-px bg-transparent"
            style={{ boxShadow: shadows.far }}
          />
          <div
            className="star-layer-mid w-px h-px bg-transparent"
            style={{ boxShadow: shadows.mid }}
          />
          <div
            className="star-layer-near w-px h-px bg-transparent"
            style={{ boxShadow: shadows.near }}
          />
          <div
            className="star-twinkle w-px h-px bg-transparent"
            style={{ boxShadow: shadows.twinkle }}
          />
        </>
      )}
    </div>
  );
}
