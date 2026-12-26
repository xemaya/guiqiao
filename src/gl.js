// A thin WebGL2 layer: programs, textures, render targets.
export function initGL(canvas) {
  const gl = canvas.getContext('webgl2', {
    antialias: false,
    alpha: false,
    powerPreference: 'high-performance',
    preserveDrawingBuffer: false,
  });
  if (!gl) return null;
  gl.getExtension('EXT_color_buffer_float');
  gl.getExtension('EXT_color_buffer_half_float');
  gl.getExtension('OES_texture_float_linear');
  gl.aniso = gl.getExtension('EXT_texture_filter_anisotropic');
  return gl;
}

export function program(gl, vs, fs, name = '') {
  const mk = (type, src) => {
    const s = gl.createShader(type);
    gl.shaderSource(s, '#version 300 es\nprecision highp float;\nprecision highp int;\n' + src);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(name + ' ' + gl.getShaderInfoLog(s));
    return s;
  };
  const p = gl.createProgram();
  gl.attachShader(p, mk(gl.VERTEX_SHADER, vs));
  gl.attachShader(p, mk(gl.FRAGMENT_SHADER, fs));
  gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(name + ' ' + gl.getProgramInfoLog(p));
  const u = {},
    n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
  for (let i = 0; i < n; i++) {
    const a = gl.getActiveUniform(p, i);
    u[a.name.replace('[0]', '')] = { l: gl.getUniformLocation(p, a.name), t: a.type, n: a.size };
  }
  let unit = 0;
  const units = {};
  gl.useProgram(p);
  for (const k in u)
    if (u[k].t === gl.SAMPLER_2D) {
      units[k] = unit;
      gl.uniform1i(u[k].l, unit++);
    }
  return {
    p,
    u,
    units,
    use(vals) {
      gl.useProgram(p);
      if (vals) this.set(vals);
      return this;
    },
    set(vals) {
      for (const k in vals) {
        const e = u[k];
        if (!e) continue;
        const v = vals[k];
        switch (e.t) {
          case gl.FLOAT:
            e.n > 1 ? gl.uniform1fv(e.l, v) : gl.uniform1f(e.l, v);
            break;
          case gl.FLOAT_VEC2:
            gl.uniform2fv(e.l, v);
            break;
          case gl.FLOAT_VEC3:
            gl.uniform3fv(e.l, v.length > 3 && e.n === 1 ? v.slice(0, 3) : v);
            break;
          case gl.FLOAT_VEC4:
            gl.uniform4fv(e.l, v);
            break;
          case gl.FLOAT_MAT3:
            gl.uniformMatrix3fv(e.l, false, v);
            break;
          case gl.FLOAT_MAT4:
            gl.uniformMatrix4fv(e.l, false, v);
            break;
          case gl.INT:
          case gl.BOOL:
            gl.uniform1i(e.l, v);
            break;
          case gl.SAMPLER_2D:
            gl.activeTexture(gl.TEXTURE0 + units[k]);
            gl.bindTexture(gl.TEXTURE_2D, v);
            break;
        }
      }
      return this;
    },
  };
}

export function target(gl, w, h, { samples = 0, float = true, linear = true } = {}) {
  const fmt = float ? gl.RGBA16F : gl.RGBA8,
    fbo = gl.createFramebuffer();
  let tex = null,
    rb = null;
  gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
  if (samples) {
    rb = gl.createRenderbuffer();
    gl.bindRenderbuffer(gl.RENDERBUFFER, rb);
    gl.renderbufferStorageMultisample(gl.RENDERBUFFER, Math.min(samples, gl.getParameter(gl.MAX_SAMPLES)), fmt, w, h);
    gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, rb);
  } else {
    tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texStorage2D(gl.TEXTURE_2D, 1, fmt, w, h);
    const f = linear ? gl.LINEAR : gl.NEAREST;
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, f);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, f);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
  }
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  return {
    fbo,
    tex,
    rb,
    w,
    h,
    free() {
      gl.deleteFramebuffer(fbo);
      tex && gl.deleteTexture(tex);
      rb && gl.deleteRenderbuffer(rb);
    },
  };
}

// Images are uploaded premultiplied and kept in sRGB so sampling is linear light.
export function texture(gl, img) {
  const t = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, t);
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.SRGB8_ALPHA8, gl.RGBA, gl.UNSIGNED_BYTE, img);
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
  gl.generateMipmap(gl.TEXTURE_2D);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.MIRRORED_REPEAT);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  if (gl.aniso) gl.texParameterf(gl.TEXTURE_2D, gl.aniso.TEXTURE_MAX_ANISOTROPY_EXT, 4);
  return { tex: t, w: img.width, h: img.height };
}
