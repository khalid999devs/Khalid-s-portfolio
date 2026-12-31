import { createContext, useContext, useEffect, useRef } from 'react';

/** The running stage, or null while it starts and where WebGL 2 is missing. */
export const StageContext = createContext(null);
export const useStage = () => useContext(StageContext);

/** Puts a shape on the stage for as long as the section is on the page. */
export const useScene = (section, anchor, { order, kind, fit, layer, onThere }) => {
  const stage = useStage();
  useEffect(() => {
    if (!stage || !section.current || !anchor.current) return undefined;
    return stage.add({
      order,
      kind,
      fit,
      layer,
      onThere,
      section: section.current,
      anchor: anchor.current,
    });
  }, [stage, section, anchor, order, kind, fit, layer, onThere]);
};

/** Lets a value of the stage follow `goal` instead of jumping there. */
export const useGlide = (goal, read, write) => {
  const stage = useStage();
  const latest = useRef({ goal, read, write });
  useEffect(() => {
    latest.current = { goal, read, write };
    stage?.wake();
  }, [stage, goal, read, write]);
  useEffect(() => {
    if (!stage) return undefined;
    return stage.animate((now, world, step) => {
      const { goal: aim, read: from, write: to } = latest.current;
      const way = aim - from(world);
      to(world, Math.abs(way) < 0.0005 ? aim : from(world) + way * (1 - Math.exp(-step * 7.7)));
      return Math.abs(way) >= 0.0005;
    });
  }, [stage]);
};

/** Calls back once, a good while before the element is on screen. Waits for the stage. */
export const useNear = (element, callback, distance = '180%') => {
  const stage = useStage();
  const latest = useRef(callback);
  useEffect(() => {
    latest.current = callback;
  });
  useEffect(() => {
    if (!stage) return undefined;
    const watcher = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        watcher.disconnect();
        latest.current();
      },
      { rootMargin: `${distance} 0px` }
    );
    watcher.observe(element.current);
    return () => watcher.disconnect();
  }, [stage, element, distance]);
};
