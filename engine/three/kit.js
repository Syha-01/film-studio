// The card, for things that stand in the round. A program knows what it's given, so a texture never has to be told its place.
const HEAD = '#version 300 es\nprecision highp float;precision highp int;precision highp sampler2D;precision highp sampler3D;precision highp sampler2DArray;precision highp usampler2D;precision highp sampler2DShadow;\n';
export function kit(gl) {
    const ANI = gl.getExtension('EXT_texture_filter_anisotropic'), KIND = { [gl.SAMPLER_2D]: gl.TEXTURE_2D, [gl.SAMPLER_3D]: gl.TEXTURE_3D, [gl.SAMPLER_2D_ARRAY]: gl.TEXTURE_2D_ARRAY, [gl.UNSIGNED_INT_SAMPLER_2D]: gl.TEXTURE_2D, [gl.SAMPLER_2D_SHADOW]: gl.TEXTURE_2D };
    const none = gl.createVertexArray();
    function prog(vs, fs, name = '') {
        const p = gl.createProgram();
        for (const [k, s] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) { const x = gl.createShader(k), src = HEAD + s; gl.shaderSource(x, src); gl.compileShader(x); if (!gl.getShaderParameter(x, gl.COMPILE_STATUS)) { const log = gl.getShaderInfoLog(x) || '', n = +(log.match(/0:(\d+)/)?.[1] || 1); throw new Error(`${name} ${log.slice(0, 500)}\n${src.split('\n').slice(n - 2, n + 1).join('\n').slice(0, 900)}`); } gl.attachShader(p, x); }
        gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(`${name} ${gl.getProgramInfoLog(p)}`);
        const u = {}; let unit = 0; for (let i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i++) { const a = gl.getActiveUniform(p, i), n = a.name.replace('[0]', ''); u[n] = { l: gl.getUniformLocation(p, a.name), t: a.type, k: KIND[a.type], unit: KIND[a.type] ? unit++ : 0 }; }
        gl.useProgram(p); for (const n in u) if (u[n].k) gl.uniform1i(u[n].l, u[n].unit); return { p, u };
    }
    const put = (P, o) => {
        for (const n in o) {
            const x = P.u[n], v = o[n]; if (!x || v == null) continue; if (x.k) { gl.activeTexture(gl.TEXTURE0 + x.unit); gl.bindTexture(x.k, v.t || v); continue; }
            switch (x.t) { case gl.FLOAT: gl.uniform1f(x.l, v); break; case gl.INT: case gl.BOOL: gl.uniform1i(x.l, v); break; case gl.FLOAT_VEC2: gl.uniform2fv(x.l, v); break; case gl.FLOAT_VEC3: gl.uniform3fv(x.l, v); break; case gl.FLOAT_VEC4: gl.uniform4fv(x.l, v); break; case gl.FLOAT_MAT4: gl.uniformMatrix4fv(x.l, false, v); break; case gl.FLOAT_MAT3: gl.uniformMatrix3fv(x.l, false, v); break; default: throw new Error(`${n} is of a kind nobody sets`); }
        }
    };
    const use = (P, ...o) => { gl.useProgram(P.p); for (const x of o) put(P, x); return P; };
    const wrap = (k, s, t = s) => { gl.texParameteri(k, gl.TEXTURE_WRAP_S, s); gl.texParameteri(k, gl.TEXTURE_WRAP_T, t); }, filt = (k, a, b) => { gl.texParameteri(k, gl.TEXTURE_MIN_FILTER, a); gl.texParameteri(k, gl.TEXTURE_MAG_FILTER, b); };
    const depthOf = (w, h) => { const d = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, d); gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT32F, w, h); return d; };
    function target(fmt, w, h, { depth = null, mips = 1, linear = true, round = false } = {}) {
        const t = gl.createTexture(), K = gl.TEXTURE_2D; gl.bindTexture(K, t); gl.texStorage2D(K, mips, fmt, w, h); const f = linear ? gl.LINEAR : gl.NEAREST; filt(K, mips > 1 ? gl.LINEAR_MIPMAP_LINEAR : f, f); wrap(K, round ? gl.REPEAT : gl.CLAMP_TO_EDGE, gl.CLAMP_TO_EDGE);
        const d = depth === true ? depthOf(w, h) : depth; return { t, f: frame(t, d), w, h, d, own: depth === true };
    }
    /** A place to draw into, with this picture and this depth. */
    function frame(t, d) { const f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0); if (d) gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, d); return f; }
    function shadow(n) { const t = gl.createTexture(), K = gl.TEXTURE_2D; gl.bindTexture(K, t); gl.texStorage2D(K, 1, gl.DEPTH_COMPONENT24, n, n); filt(K, gl.LINEAR, gl.LINEAR); wrap(K, gl.CLAMP_TO_EDGE); gl.texParameteri(K, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE); gl.texParameteri(K, gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL); const f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, K, t, 0); gl.drawBuffers([gl.NONE]); return { t, f, w: n, h: n }; }
    const drop = (o) => { if (!o) return; if (o.t) gl.deleteTexture(o.t); if (o.f) gl.deleteFramebuffer(o.f); if (o.own) gl.deleteRenderbuffer(o.d); if (o.v) gl.deleteVertexArray(o.v); for (const b of o.b || []) gl.deleteBuffer(b); };
    const plainStore = (flip = false, pre = false) => { gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, pre); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, flip); gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); };
    /** A picture. srgb when it's a colour, so the card mixes it as light. */
    function tex(src, { srgb = false, round = false, pre = false, near = false, mips = true, wrapS, wrapT } = {}) {
        const t = gl.createTexture(), K = gl.TEXTURE_2D; gl.bindTexture(K, t); plainStore(false, pre); gl.texImage2D(K, 0, srgb ? gl.SRGB8_ALPHA8 : gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, src); if (mips) gl.generateMipmap(K); filt(K, near ? (mips ? gl.NEAREST_MIPMAP_NEAREST : gl.NEAREST) : mips ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR, near ? gl.NEAREST : gl.LINEAR); const w = round ? gl.REPEAT : gl.CLAMP_TO_EDGE; wrap(K, wrapS || w, wrapT || w); if (ANI && mips && !near) gl.texParameterf(K, ANI.TEXTURE_MAX_ANISOTROPY_EXT, 8); return { t, w: src.width, h: src.height };
    }
    const raw = (inside, fmt, type, w, h, data) => { const t = gl.createTexture(), K = gl.TEXTURE_2D; plainStore(); gl.bindTexture(K, t); gl.texImage2D(K, 0, inside, w, h, 0, fmt, type, data); filt(K, gl.NEAREST, gl.NEAREST); wrap(K, gl.CLAMP_TO_EDGE); return { t, w, h }; };
    /** Pictures of one shape in one pile, each filling its card as a photo would. */
    function pile(pics, w, h) {
        const n = Math.max(1, pics.length), t = gl.createTexture(), K = gl.TEXTURE_2D_ARRAY; gl.bindTexture(K, t); gl.texStorage3D(K, 1 + Math.floor(Math.log2(Math.max(w, h))), gl.SRGB8_ALPHA8, w, h, n); plainStore(); const cv = new OffscreenCanvas(w, h), g = cv.getContext('2d', { willReadFrequently: true }); g.imageSmoothingQuality = 'high';
        pics.forEach((p, i) => { const k = Math.max(w / p.width, h / p.height), a = w / k, b = h / k; g.drawImage(p, (p.width - a) / 2, (p.height - b) / 2, a, b, 0, 0, w, h); gl.texSubImage3D(K, 0, 0, 0, i, w, h, 1, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(g.getImageData(0, 0, w, h).data.buffer)); });
        gl.generateMipmap(K); filt(K, gl.LINEAR_MIPMAP_LINEAR, gl.LINEAR); wrap(K, gl.CLAMP_TO_EDGE); if (ANI) gl.texParameterf(K, ANI.TEXTURE_MAX_ANISOTROPY_EXT, 8); return { t, w, h, n };
    }
    /** Corners packed one after another; sizes are how many numbers each of their properties takes. */
    function mesh(data, sizes, { index = null, stay = gl.STATIC_DRAW } = {}) {
        const v = gl.createVertexArray(), b = gl.createBuffer(), all = sizes.reduce((a, n) => a + n, 0), d = data instanceof Float32Array ? data : new Float32Array(data); gl.bindVertexArray(v); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, d, stay); sizes.reduce((at, n, i) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, gl.FLOAT, false, all * 4, at); return at + n * 4; }, 0); const o = { v, b: [b], n: d.length / all, sizes }; if (index) { const e = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, e); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, index, gl.STATIC_DRAW); o.b.push(e); o.n = index.length; o.i = index instanceof Uint32Array ? gl.UNSIGNED_INT : gl.UNSIGNED_SHORT; } gl.bindVertexArray(null); return o;
    }
    /** Something each copy has of its own, on top of the corners. */
    function each(m, at, sizes, data, stay = gl.DYNAMIC_DRAW) { const b = gl.createBuffer(), all = sizes.reduce((a, n) => a + n, 0); gl.bindVertexArray(m.v); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, data, stay); sizes.reduce((off, n, i) => { gl.enableVertexAttribArray(at + i); gl.vertexAttribPointer(at + i, n, gl.FLOAT, false, all * 4, off); gl.vertexAttribDivisor(at + i, 1); return off + n * 4; }, 0); gl.bindVertexArray(null); m.b.push(b); return b; }
    const refill = (b, data) => { gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferSubData(gl.ARRAY_BUFFER, 0, data); };
    const draw = (m, copies = 0, kind = gl.TRIANGLES) => { gl.bindVertexArray(m.v); if (m.i) { if (copies) gl.drawElementsInstanced(kind, m.n, m.i, 0, copies); else gl.drawElements(kind, m.n, m.i, 0); } else if (copies) gl.drawArraysInstanced(kind, 0, m.n, copies); else gl.drawArrays(kind, 0, m.n); };
    const bare = (n, copies = 0, kind = gl.TRIANGLES) => { gl.bindVertexArray(none); if (copies) gl.drawArraysInstanced(kind, 0, n, copies); else gl.drawArrays(kind, 0, n); };
    const to = (r) => { gl.bindFramebuffer(gl.FRAMEBUFFER, r.f); gl.viewport(0, 0, r.w, r.h); };
    const mip = (r) => { gl.bindTexture(gl.TEXTURE_2D, r.t); gl.generateMipmap(gl.TEXTURE_2D); };
    return { gl, prog, put, use, target, frame, shadow, drop, tex, raw, pile, mesh, each, refill, draw, bare, to, mip };
}
