// The mist over a city, for its shaders: `at` is the place, in its axes.
export const AIR = /* glsl */`
  uniform vec3 haze;
  uniform vec2 focus;
  uniform float reach, edge, thick;
  varying vec3 at;
  float misty() {
    float d = length(at.xz - focus) / reach;
    float far = smoothstep(0.2, 1.0, d);
    float low = thick * smoothstep(0.12, 0.7, d) * exp(-max(at.y, 0.0) / 50.0); // thicker by the ground: roofs stand out of it
    float out_ = smoothstep(edge - 900.0, edge - 150.0, max(abs(at.x), abs(at.z))); // mist where the city ends
    return max(1.0 - (1.0 - far) * (1.0 - low), out_);
  }
  vec3 air(vec3 c) { return mix(c, haze, misty()); }`;
