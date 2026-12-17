/**
 * House and landmark labels for Gingerbread Village.
 *
 * Pure core (`projectLabel`) has no DOM/THREE access at import time, so it
 * can be unit-tested in Node. `createLabels` is browser-only glue.
 *
 * Camera contract (plain arrays, orthonormal normalized basis):
 *   camera = { position: [x,y,z], forward: [x,y,z], right: [x,y,z],
 *              up: [x,y,z], tanHalfFovY, aspect }
 */

/**
 * Project a world point to viewport pixels.
 * @param {[number,number,number]} point
 * @param {{position:number[],forward:number[],right:number[],up:number[],tanHalfFovY:number,aspect:number}} camera
 * @param {number} width viewport width in pixels
 * @param {number} height viewport height in pixels
 * @returns {{x:number,y:number}|null} pixel coords, or null when behind
 *   the camera (dot(point-position, forward) <= 0) or outside the frustum.
 */
export function projectLabel(point, camera, width, height) {
  if (!Array.isArray(point) || point.length < 3) return null;
  if (!camera || !Array.isArray(camera.position) || !Array.isArray(camera.forward) ||
      !Array.isArray(camera.right) || !Array.isArray(camera.up)) return null;
  if (!(width > 0) || !(height > 0)) return null;
  const { tanHalfFovY, aspect } = camera;
  if (!(tanHalfFovY > 0) || !(aspect > 0)) return null;

  const dx = point[0] - camera.position[0];
  const dy = point[1] - camera.position[1];
  const dz = point[2] - camera.position[2];
  if (!Number.isFinite(dx) || !Number.isFinite(dy) || !Number.isFinite(dz)) return null;

  const dot = (a) => dx * a[0] + dy * a[1] + dz * a[2];
  const zCam = dot(camera.forward);
  if (!(zCam > 0)) return null; // behind camera (dot <= 0)

  const ndcX = (dot(camera.right) / zCam) / (tanHalfFovY * aspect);
  const ndcY = (dot(camera.up) / zCam) / tanHalfFovY;
  if (!Number.isFinite(ndcX) || !Number.isFinite(ndcY)) return null;
  if (Math.abs(ndcX) > 1 || Math.abs(ndcY) > 1) return null; // outside frustum

  return {
    x: ((ndcX + 1) / 2) * width,
    y: ((1 - ndcY) / 2) * height,
  };
}

const LABEL_CSS = `
.gv-labels{position:fixed;inset:0;overflow:hidden;pointer-events:none;z-index:1;}
.gv-label{position:absolute;left:0;top:0;transform:translate(-50%,-100%);padding:2px 8px;border-radius:999px;background:rgba(43,26,18,.72);border:1px solid rgba(255,214,150,.35);color:#fff7e8;font:500 12px/1.4 "Alegreya Sans",system-ui,sans-serif;letter-spacing:.02em;white-space:nowrap;pointer-events:none;text-shadow:0 1px 2px rgba(0,0,0,.6);will-change:transform;}
`;

/**
 * Create floating labels. Browser-only.
 * @param {Array<{id:string,title:string,y?:number,position?:number[],anchor?:number[],pos?:number[]}>} items
 *   `y` is a world-space Y offset above the anchor point `position`
 *   ([x,y,z], aliases `anchor`/`pos`; defaults to [0,0,0]).
 * @returns {{update(cameraLike:object,width:number,height:number):void,
 *            setVisible(id:string,visible:boolean):void, destroy():void}}
 */
export function createLabels(items = []) {
  if (typeof document === "undefined") {
    throw new Error("createLabels is browser-only");
  }

  const style = document.createElement("style");
  style.textContent = LABEL_CSS;
  (document.head || document.body).appendChild(style);

  const container = document.createElement("div");
  container.className = "gv-labels";
  container.setAttribute("aria-hidden", "true");
  document.body.appendChild(container);

  const entries = [];
  const byId = new Map();
  for (const item of items) {
    const el = document.createElement("div");
    el.className = "gv-label";
    el.textContent = item.title ?? String(item.id ?? "");
    if (item.id != null) el.dataset.id = String(item.id);
    el.style.display = "none";
    container.appendChild(el);
    const entry = { item, el, visible: true };
    entries.push(entry);
    if (item.id != null) byId.set(String(item.id), entry);
  }

  let destroyed = false;
  let lastUpdate = null;

  function update(cameraLike, width, height) {
    if (destroyed) return;
    lastUpdate = [cameraLike, width, height];
    for (const { item, el, visible } of entries) {
      if (!visible) {
        el.style.display = "none";
        continue;
      }
      const anchor = item.position ?? item.anchor ?? item.pos ?? item.point ?? [0, 0, 0];
      const projected = projectLabel(
        [anchor[0] ?? 0, (anchor[1] ?? 0) + (item.y ?? 0), anchor[2] ?? 0],
        cameraLike, width, height,
      );
      if (!projected) {
        el.style.display = "none";
        continue;
      }
      el.style.display = "";
      el.style.transform = `translate(${projected.x}px,${projected.y}px) translate(-50%,-100%)`;
    }
  }

  function setVisible(id, visible) {
    const entry = byId.get(String(id));
    if (!entry) return;
    entry.visible = Boolean(visible);
    if (!entry.visible) {
      entry.el.style.display = "none";
    } else if (lastUpdate && !destroyed) {
      update(...lastUpdate);
    }
  }

  function destroy() {
    if (destroyed) return;
    destroyed = true;
    container.remove();
    style.remove();
    entries.length = 0;
    byId.clear();
  }

  return { update, setVisible, destroy };
}
