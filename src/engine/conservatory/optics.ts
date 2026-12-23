import { PerspectiveCamera, Vector3 } from 'three';

// The original survey spans 1518 divisions vertically at the tree axis.
// Convert the joinery, branches and furniture to metres at their common root.
export const metrePerUnit = .00225;
export const lensDistance = 2220;
export const floor = -1260;
export const wallAngle = 1.272;
export const leftCorner = new Vector3(586,0,-145);
export const hearthCentre = new Vector3(2450,floor,125);
export const hearthAngle = -.715;
export const seatCentre = new Vector3(1936,floor,-146);
export const pegWall = (x:number,y:number,depth:number) => new Vector3(
  leftCorner.x+x*Math.cos(wallAngle)+depth*Math.sin(wallAngle),y,
  leftCorner.z-x*Math.sin(wallAngle)+depth*Math.cos(wallAngle));

export function frame(camera:PerspectiveCamera, centre:Vector3, aspect:number, lateral=0) {
  // Shift the film gate while zooming. A 36 mm gate at 16:9 starts at 29.6 mm.
  const distance=lensDistance*(1-.23*(1-Math.exp(-4*(centre.z-1))));
  const height=1518/centre.z, width=height*aspect;
  camera.position.set(lateral*metrePerUnit,495*metrePerUnit,distance*metrePerUnit);
  camera.fov=2*Math.atan(height/(2*distance))*180/Math.PI;
  camera.setViewOffset(width,height,centre.x-1360-lateral,centre.y-765,width,height);
}
