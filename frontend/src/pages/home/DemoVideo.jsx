import React, { useEffect, useRef, useState } from 'react';
import { Pause, Play } from 'lucide-react';

const stillness = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

/** A silent screen recording in a browser frame. It plays only while it is on screen. */
const DemoVideo = ({ name, label }) => {
  const video = useRef(null);
  const [playing, setPlaying] = useState(false);
  const stopped = useRef(stillness()); // the visitor's choice wins over scrolling

  useEffect(() => {
    const element = video.current;
    if (!element || !window.IntersectionObserver) return undefined;
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) element.pause();
      else if (!stopped.current) element.play()?.catch(() => {});
    }, { threshold: 0.35 });
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  const toggle = () => {
    const element = video.current;
    stopped.current = !element.paused;
    if (element.paused) element.play()?.catch(() => {});
    else element.pause();
  };

  return (
    <figure className="relative overflow-hidden rounded-[14px] border border-slate-200 bg-white shadow-[0_24px_60px_-20px_rgba(9,30,66,0.35)]">
      <div className="flex gap-1.5 border-b border-slate-200 bg-slate-50 px-4 py-2.5">
        {['bg-rose-400', 'bg-amber-400', 'bg-emerald-400'].map((color) => <span key={color} className={`h-2.5 w-2.5 rounded-full ${color}`} />)}
      </div>
      <video ref={video} className="block w-full aspect-video" muted loop playsInline preload="none"
        poster={`${process.env.PUBLIC_URL}/videos/${name}.jpg`} aria-label={label}
        onPlay={() => setPlaying(true)} onPause={() => setPlaying(false)}>
        <source src={`${process.env.PUBLIC_URL}/videos/${name}.mp4`} type="video/mp4" />
      </video>
      <button type="button" onClick={toggle} aria-label={playing ? `Pause: ${label}` : `Play: ${label}`}
        className="absolute bottom-3 right-3 flex h-9 w-9 items-center justify-center rounded-full bg-slate-900/75 text-white hover:bg-slate-900">
        {playing ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
      </button>
    </figure>
  );
};

export default DemoVideo;
