import type { Vector3 } from 'three'

// All dimensions are in metres. The graded band belongs to the silhouette,
// not the screen: changing FOV or shoulder keeps the same part of Íris clear.
export const sight = {
  lens: .43, lensEdge: .84,
  head: .19, body: .28, edge: .09,
  front: .05,
} as const

/** Only the colour pass for the marked utility network uses these uniforms.
 * Keep eye-relative head and spine vectors so a reflected camera can opt out
 * and the fragment shader doesn't need an extra projection or depth sample. */
export class CableVisibility {
  readonly points = { value: new Float32Array(12) }

  hide() {
    this.points.value[3] = 0
  }

  update(eye: Vector3, feet: Vector3, head?: Vector3, chest?: Vector3) {
    const p = this.points.value
    p[0] = eye.x
    p[1] = eye.y
    p[2] = eye.z
    const x = head?.x ?? feet.x, y = head?.y ?? feet.y + 1.59, z = head?.z ?? feet.z
    p[4] = x - eye.x
    p[5] = y - eye.y
    p[6] = z - eye.z
    p[7] = sight.head
    // Extend head-to-chest to the pelvis. This works for a crouching rider
    // or a forward-leaning glide as well as for an upright stance.
    p[8] = chest ? 2.1 * (chest.x - x) : feet.x - x
    p[9] = chest ? 2.1 * (chest.y - y) : feet.y + .89 - y
    p[10] = chest ? 2.1 * (chest.z - z) : feet.z - z
    p[11] = sight.body
    const head2 = p[4] ** 2 + p[5] ** 2 + p[6] ** 2
    const hip2 = (p[4] + p[8]) ** 2 + (p[5] + p[9]) ** 2 + (p[6] + p[10]) ** 2
    p[3] = Math.max(sight.lensEdge ** 2, head2, hip2)
  }
}

// Find the closest point on the projected head-to-hip segment. Measure
// clearance in the plane perpendicular to this particular viewing ray.
// Never erase the part of a wire beyond the person or extend the cut down
// to the conductor at their feet. A stable screen-space pattern softens the
// edge without introducing alpha blending, a second draw or a sorting pass.
export const visibilityGLSL = `
  uniform vec4 cableSight[3];
  bool hideCable(vec3 point) {
    vec3 eyeOffset = cameraPosition - cableSight[0].xyz;
    vec3 ray = point - cameraPosition;
    float r2 = dot(ray, ray);
    if (r2 >= cableSight[0].w || dot(eyeOffset, eyeOffset) > 0.0001) return false;
    if (r2 <= ${sight.lens ** 2}) return true;
    float fade = 1.0 - smoothstep(${sight.lens ** 2}, ${sight.lensEdge ** 2}, r2);
    vec3 head = cableSight[1].xyz;
    vec3 spine = cableSight[2].xyz;
    float invR = inversesqrt(r2);
    vec3 dir = ray * invR;
    vec3 across = spine - dir * dot(dir, spine);
    float u = clamp(-dot(head, across) / max(0.000001, dot(across, across)), 0.0, 1.0);
    vec3 centre = head + spine * u;
    float depth = dot(centre, dir);
    float front = depth - r2 * invR;
    if (front > 0.0) {
      vec3 diff = centre - dir * depth;
      float radius = mix(cableSight[1].w, cableSight[2].w, smoothstep(0.0, 0.45, u));
      float outer = radius + ${sight.edge};
      float coverage = 1.0 - smoothstep(radius * radius, outer * outer, dot(diff, diff));
      fade = max(fade, coverage * smoothstep(0.0, ${sight.front}, front));
    }
    if (fade <= 0.0) return false;
    if (fade >= 1.0) return true;
    float noise = fract(52.982 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
    return fade > noise;
  }
`
