// The mist over a city, for its shaders: `at` is the place, in its axes.
export const AIR = /* glsl */`
  uniform vec3 haze;
  uniform vec2 focus;
  uniform float reach, edge;
  varying vec3 at;
  float misty() {
    float d = length(at.xz - focus) / reach;
    float far = smoothstep(0.3, 1.0, d);
    float out_ = smoothstep(edge - 900.0, edge - 150.0, max(abs(at.x), abs(at.z))); // mist where the city ends
    return max(far, out_);
  }
  vec3 air(vec3 c) { return mix(c, haze, misty()); }`;
