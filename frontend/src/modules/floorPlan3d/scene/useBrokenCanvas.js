import { useLayoutEffect } from 'react';

/**
 * Calls onBroken when the canvas can't be drawn on any more: the browser took its graphics context away (phones do, when
 * memory is short or the page was in the background), or a shader doesn't work, which can be the first sign of that.
 */
export default function useBrokenCanvas(gl, onBroken) {
  useLayoutEffect(() => { // before anything is drawn
    const el = gl.domElement;
    el.addEventListener('webglcontextlost', onBroken);
    gl.debug.onShaderError = (context, program) => {
      console.warn('3D map: a shader failed', context.getProgramInfoLog(program));
      onBroken();
    };
    return () => {
      el.removeEventListener('webglcontextlost', onBroken);
      gl.debug.onShaderError = null;
    };
  }, [gl, onBroken]);
}
