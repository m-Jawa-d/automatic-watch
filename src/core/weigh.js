/** Weight, balance point and inertia of a solid, measured on the mesh that is drawn. Units: g, mm. */

/**
 * Sums over the closed surface: each triangle stands for the column between it and z = 0.
 * @param meshes  @param density finish name → g/mm³
 */
export function weigh(meshes, density) {
  let mass = 0, x = 0, y = 0, inertia = 0;
  for (const o of meshes) {
    const p = o.geometry.attributes.position, ix = o.geometry.index.array, rho = density(o.userData.finish);
    for (let k = 0; k < ix.length; k += 3) {
      const [a, b, c] = [0, 1, 2].map((j) => [p.getX(ix[k + j]), p.getY(ix[k + j]), p.getZ(ix[k + j])]);
      const area = ((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])) / 2;
      for (const [q, r] of [[a, b], [b, c], [c, a]]) {
        const u = (q[0] + r[0]) / 2, v = (q[1] + r[1]) / 2, m = (rho * area * (q[2] + r[2])) / 6;
        mass += m;
        x += m * u;
        y += m * v;
        inertia += m * (u * u + v * v);
      }
    }
  }
  return { mass, x: x / mass, y: y / mass, inertia };
}
