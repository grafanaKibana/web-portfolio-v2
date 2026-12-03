import { resolveHeroCover, resolveHeroRaster } from "../hero-background.helpers";
import { type Rgb, lumaOf, resolveDitherRamp, resolveLumaRange } from "./hero-dither.helpers";
import { composeDitherShader, heroDitherVertexShader } from "./hero-dither.shader";
import type { DitherPreset } from "@/lib/dither/dither-preset";
import { observeDarkTheme } from "@/lib/dither/dither";

/** Renderer names of CPU rasterizers that run WebGL in software. */
const SOFTWARE_RENDERER = /swiftshader|llvmpipe|softpipe|software|basic render/i;

/** Mip bias that smooths the original field enough to hide its baked grain between marks. */
const SOURCE_FIELD_BIAS = 2.5;

/** Ambient motion redraws at 30 frames per second. */
const FRAME_INTERVAL_MS = 1000 / 30;
/** Time the marks take to develop over the still field when the overlay first appears. */
const ARRIVAL_MS = 800;

/** Tone samples are taken at this size; the field is smooth enough that a few thousand pixels describe its range. */
const SAMPLE_SIZE = [96, 63] as const;

/** Color theme a field and its palette belong to. */
type ColorTheme = "light" | "dark";

/** Uploaded field texture with the pixels its tone span is measured from. */
type Field = { texture: WebGLTexture; width: number; height: number; bias: number; samples: Uint8ClampedArray };

/** Overlay box and the share of it the hero covers, measured when the layout changes instead of every frame. */
type Layout = { width: number; height: number; patternEnd: number };

/** Local field images and palettes for both color themes. */
export type HeroDitherInputs = {
  sources: { light: string; dark: string };
  /** Width of the original field images, which the smoothing is tuned against. */
  sourceWidth: number;
  palettes: { light: readonly string[]; dark: readonly string[] };
};

/** Redraws the hero field through a dither preset on its own overlay canvas. */
export class HeroDitherRenderer {
  private gl: WebGL2RenderingContext | null = null;
  private readonly fields = new Map<ColorTheme, Field>();
  private readonly loading = new Map<ColorTheme, Promise<void>>();
  private field: Field | null = null;
  private luma: readonly [number, number] = [0, 1];
  private layout: Layout | null = null;
  private preset: DitherPreset | null = null;
  private readonly programs = new Map<string, WebGLProgram>();
  private readonly compiling = new Map<string, Promise<WebGLProgram>>();
  private readonly locations = new Map<WebGLProgram, Map<string, WebGLUniformLocation | null>>();
  private limits: readonly [number, readonly [number, number]] | null = null;
  private readonly textures = new Map<string, WebGLTexture>();
  private colorTheme: ColorTheme = "light";
  private ramp: Rgb[] = [];
  private page: Rgb = [1, 1, 1];
  private veil: { color: Rgb; opacity: number } = { color: [1, 1, 1], opacity: 0 };
  private generation = 0;
  private frame = 0;
  private lastFrame = 0;
  private resized = false;
  private visible = true;
  /** When the marks began to develop; null until the opening splash has cleared the field. */
  private arrivalStart: number | null = null;
  private arrived = false;
  private disposed = false;
  /** Renderers detached from their canvas and not yet disposed. */
  private static readonly parked = new WeakMap<HTMLCanvasElement, HeroDitherRenderer>();
  private readonly cleanups: (() => void)[] = [];
  private readonly reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

  /**
   * Retains the overlay canvas, the preset it draws, and the theme inputs it draws from.
   * @param canvas - Decorative surface layered above the static hero.
   * @param target - Preset to draw.
   * @param inputs - Field images and palettes for both color themes.
   */
  constructor(private readonly canvas: HTMLCanvasElement, private readonly target: DitherPreset, private readonly inputs: HeroDitherInputs) {}

  /**
   * Starts a renderer on a canvas, or carries on the one just detached from it with the same preset and inputs.
   * @param canvas - Decorative surface layered above the static hero.
   * @param target - Preset to draw.
   * @param inputs - Field images and palettes for both color themes.
   * @returns A function that detaches the renderer, disposing it unless the canvas is attached again in the same task.
   */
  static attach(canvas: HTMLCanvasElement, target: DitherPreset, inputs: HeroDitherInputs) {
    // React's development remount detaches and reattaches the same canvas in one pass; carrying the renderer over keeps the overlay drawn instead of hiding it and developing the marks a second time.
    const parked = HeroDitherRenderer.parked.get(canvas);
    HeroDitherRenderer.parked.delete(canvas);
    const same = parked?.target === target && parked.inputs.sourceWidth === inputs.sourceWidth
      && parked.inputs.sources.light === inputs.sources.light && parked.inputs.sources.dark === inputs.sources.dark;
    if (parked && !same) parked.dispose();
    const renderer = parked && same ? parked : new HeroDitherRenderer(canvas, target, inputs);
    if (renderer !== parked) renderer.start();
    return () => {
      HeroDitherRenderer.parked.set(canvas, renderer);
      queueMicrotask(() => {
        if (HeroDitherRenderer.parked.get(canvas) !== renderer) return;
        HeroDitherRenderer.parked.delete(canvas);
        renderer.dispose();
      });
    };
  }

  /** Observes the color theme, size, visibility, and motion preference. */
  start() {
    /** Requests a redraw for visibility and preference changes. */
    const schedule = () => { this.requestFrame(); };
    // Zooming resizes continuously; each change only needs one redraw at the next frame, not a reload.
    const resize = new ResizeObserver(() => {
      this.resized = true;
      this.layout = null;
      schedule();
    });
    const intersection = new IntersectionObserver(([entry]) => {
      this.visible = entry?.isIntersecting ?? true;
      schedule();
    });
    resize.observe(this.canvas);
    intersection.observe(this.canvas);
    this.cleanups.push(
      observeDarkTheme(() => { void this.update(); }),
      () => { resize.disconnect(); },
      () => { intersection.disconnect(); },
      this.listen(document, "visibilitychange", schedule),
      this.listen(this.reducedMotion, "change", schedule),
      this.listen(this.canvas, "webglcontextlost", (event) => {
        event.preventDefault();
        this.generation += 1;
        this.release();
        this.setState("fallback");
      }),
      this.listen(this.canvas, "webglcontextrestored", () => { void this.update(); }),
    );
    void this.update();
  }

  /** Stops drawing and releases observers and GPU resources. */
  dispose() {
    this.disposed = true;
    this.generation += 1;
    window.cancelAnimationFrame(this.frame);
    this.cleanups.splice(0).forEach((cleanup) => { cleanup(); });
    this.canvas.removeAttribute("data-opening-pending");
    this.release();
    // A canvas still in the document is being remounted (React development double effects) and reuses this context.
    if (!this.canvas.isConnected) this.gl?.getExtension("WEBGL_lose_context")?.loseContext();
    this.gl = null;
  }

  /**
   * Adds an event listener and returns its removal.
   * @param target - Event source.
   * @param type - Event name.
   * @param listener - Handler to register.
   * @returns A function that removes the listener.
   */
  private listen(target: EventTarget, type: string, listener: (event: Event) => void) {
    target.addEventListener(type, listener);
    return () => { target.removeEventListener(type, listener); };
  }

  /**
   * Publishes whether the overlay should be visible.
   * @param state - Off, drawn, or unavailable.
   */
  private setState(state: "off" | "ready" | "fallback") {
    // The opening splash holds the page until the first frame is drawn or given up on.
    if (state !== "off") this.canvas.removeAttribute("data-opening-pending");
    if (!this.disposed && this.canvas.dataset.ditherState !== state) this.canvas.dataset.ditherState = state;
  }

  /** @returns Whether ambient motion should run for the current preset and viewing conditions. */
  private animating() {
    return this.preset !== null && !this.reducedMotion.matches && !document.hidden && this.visible && (!this.arrived || this.preset.tone.tide.amount > 0);
  }

  /** @returns Whether the marks are still developing over the still field. */
  private arriving() {
    return this.arrivalStart !== null && !this.arrived;
  }

  /** @returns Whether the opening splash still covers the field's marks, so its leaving edge never cuts across half-developed ones. */
  private curtained() {
    if (document.documentElement.dataset.splashPending === "true") return true;
    const splash = document.querySelector('[data-slot="opening-splash"][data-state="exiting"]');
    const hero = this.canvas.parentElement;
    if (!splash || !hero) return false;
    // The marks have thinned into the page over the hero's last tenth, and the splash eases through its final stretch slowly.
    return splash.getBoundingClientRect().top < 0.9 * Math.min(window.innerHeight, hero.getBoundingClientRect().bottom);
  }

  /**
   * Advances the one-time arrival, which starts once the field is in the open and which reduced motion skips for good.
   * @param now - Frame timestamp in milliseconds.
   * @returns Eased progress from the still field to the finished marks.
   */
  private arrival(now: number) {
    if (this.reducedMotion.matches) this.arrived = true;
    if (this.arrived) return 1;
    if (this.arrivalStart === null) {
      if (this.curtained()) return 0;
      this.arrivalStart = now;
    }
    const progress = Math.min(1, Math.max(0, (now - this.arrivalStart) / ARRIVAL_MS));
    this.arrived = progress === 1;
    return 1 - (1 - progress) ** 2;
  }

  /** Coalesces redraw requests into the next permitted animation frame. */
  private requestFrame() {
    if (!this.preset || this.frame) return;
    this.frame = window.requestAnimationFrame(this.tick);
  }

  /**
   * Draws one frame and keeps ambient motion running at a bounded rate.
   * @param now - Frame timestamp in milliseconds.
   */
  private readonly tick = (now: number) => {
    this.frame = 0;
    if (!this.animating() || this.arriving() || now - this.lastFrame >= FRAME_INTERVAL_MS || this.resized) {
      this.lastFrame = now;
      this.resized = false;
      // A frame that fits again after one that did not, such as after zooming back out, brings the overlay back.
      this.setState(this.draw(now) ? "ready" : "fallback");
    }
    if (this.animating()) this.frame = window.requestAnimationFrame(this.tick);
  };

  /** Loads what the preset needs for the current color theme, then draws the overlay. */
  private async update() {
    if (this.disposed) return;
    const generation = ++this.generation;
    const preset = this.target;
    this.colorTheme = document.documentElement.classList.contains("dark") ? "dark" : "light";
    try {
      const gl = this.context();
      const theme = this.colorTheme;
      // The shader compiles while the field loads.
      const program = this.program(gl, preset);
      program.catch(() => undefined);
      if (!this.fields.has(theme)) {
        // The page's foregrounds switch theme at once, so a field of the other theme hides, and stops drawing, until this one is ready.
        this.preset = null;
        window.cancelAnimationFrame(this.frame);
        this.frame = 0;
        this.setState("off");
        await this.loadField(gl, theme);
      }
      if (generation !== this.generation) return;
      await program;
      await this.presetTexture(gl, preset, generation);
      const field = this.fields.get(theme);
      if (generation !== this.generation || !field) return;
      // The preset is committed only once its program and textures exist, so the previous loop never draws it half-loaded.
      this.preset = preset;
      this.field = field;
      this.readColors();
      this.luma = this.lumaRange(field.samples);
      window.cancelAnimationFrame(this.frame);
      this.frame = 0;
      this.setState(this.draw(performance.now()) ? "ready" : "fallback");
      this.requestFrame();
      // Both fields are a few kilobytes; holding the other one lets a theme switch redraw within the same frame instead of blanking the overlay.
      this.loadField(gl, theme === "dark" ? "light" : "dark").catch(() => undefined);
    } catch {
      if (generation !== this.generation) return;
      this.release();
      this.setState("fallback");
    }
  }

  /**
   * Creates the WebGL2 context once.
   * @returns The overlay context.
   * @throws When hardware-accelerated WebGL2 is unavailable.
   */
  private context() {
    if (this.gl && !this.gl.isContextLost()) return this.gl;
    // Software rendering would run the full-frame shader on the CPU, so those devices keep the static field instead.
    const gl = this.canvas.getContext("webgl2", { alpha: true, antialias: false, depth: false, stencil: false, preserveDrawingBuffer: true, failIfMajorPerformanceCaveat: true });
    if (!gl) throw new Error("Hero dither requires hardware-accelerated WebGL2");
    const debug = gl.getExtension("WEBGL_debug_renderer_info");
    const renderer = debug ? String(gl.getParameter(debug.UNMASKED_RENDERER_WEBGL)) : "";
    // Headless and blocklisted browsers can hand out software renderers without flagging the caveat.
    if (SOFTWARE_RENDERER.test(renderer)) throw new Error("Hero dither requires hardware-accelerated WebGL2");
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    this.gl = gl;
    return gl;
  }

  /**
   * Compiles, or reuses, the program built around a preset's marks; one compile per preset is shared by overlapping updates.
   * @param gl - Overlay context.
   * @param preset - Preset whose shader to build.
   * @returns The linked program.
   * @throws When the shader fails to compile or link, or the context is lost meanwhile.
   */
  private program(gl: WebGL2RenderingContext, preset: DitherPreset) {
    let pending = this.compiling.get(preset.id);
    if (!pending) {
      pending = this.compile(gl, preset);
      this.compiling.set(preset.id, pending);
      pending.catch(() => { this.compiling.delete(preset.id); });
    }
    return pending;
  }

  /**
   * Compiles and links a preset's program, letting the driver compile off the main thread where it can.
   * @param gl - Overlay context.
   * @param preset - Preset whose shader to build.
   * @returns The linked program.
   * @throws When the shader fails to compile or link, or the context is lost meanwhile.
   */
  private async compile(gl: WebGL2RenderingContext, preset: DitherPreset) {
    const program = gl.createProgram();
    const shaders = ([[gl.VERTEX_SHADER, heroDitherVertexShader], [gl.FRAGMENT_SHADER, composeDitherShader(preset.shader)]] as const).map(([type, source]) => {
      const shader = gl.createShader(type);
      if (!shader) throw new Error("Dither shader unavailable");
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      gl.attachShader(program, shader);
      return shader;
    });
    gl.linkProgram(program);
    // Reading any status straight away would block until compilation finishes; the extension lets frames keep painting meanwhile.
    const parallel = gl.getExtension("KHR_parallel_shader_compile");
    while (parallel && !gl.isContextLost() && gl.getProgramParameter(program, parallel.COMPLETION_STATUS_KHR) === false) {
      // A short timer checks back sooner than the next frame, which the page's start-up work can delay.
      await new Promise((resolve) => { window.setTimeout(resolve, 4); });
    }
    if (gl.isContextLost()) throw new Error("Dither context lost while compiling");
    const linked = Boolean(gl.getProgramParameter(program, gl.LINK_STATUS));
    const log = linked ? "" : shaders.map((shader) => gl.getShaderInfoLog(shader) ?? "").join("\n").trim();
    shaders.forEach((shader) => { gl.deleteShader(shader); });
    if (!linked) {
      gl.deleteProgram(program);
      throw new Error(log || "Dither shader linking failed");
    }
    this.programs.set(preset.id, program);
    return program;
  }

  /**
   * Creates a mipmapped texture from an image source.
   * @param gl - Overlay context.
   * @param unit - Texture unit to bind.
   * @param source - Pixels to upload.
   * @returns The bound texture.
   */
  private upload(gl: WebGL2RenderingContext, unit: number, source: TexImageSource) {
    const texture = gl.createTexture();
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source);
    gl.generateMipmap(gl.TEXTURE_2D);
    return texture;
  }

  /**
   * Decodes and uploads one theme's field once; overlapping requests share the same load.
   * @param gl - Overlay context.
   * @param theme - Color theme whose field to load.
   * @returns A promise that settles when the field is held, or rejects when it cannot be decoded.
   */
  private loadField(gl: WebGL2RenderingContext, theme: ColorTheme) {
    let pending = this.loading.get(theme);
    if (!pending) {
      const image = new Image();
      image.src = this.inputs.sources[theme];
      // A preloaded field is usually complete as soon as it is named and uploads without waiting; otherwise one decode is a single wait.
      const load = (image.complete && image.naturalWidth > 0 ? Promise.resolve() : image.decode()).then(() => {
        // A load that outlived its context, or was replaced after one was lost, uploads nothing.
        if (this.loading.get(theme) !== load) return;
        if (this.gl === gl && !gl.isContextLost()) this.fields.set(theme, this.uploadField(gl, image));
        else this.loading.delete(theme);
      });
      this.loading.set(theme, pending = load);
      load.catch(() => {
        if (this.loading.get(theme) === load) this.loading.delete(theme);
      });
    }
    return pending;
  }

  /**
   * Uploads a decoded field and keeps a small copy of its pixels for tone measurement.
   * @param gl - Overlay context.
   * @param image - Decoded field.
   * @returns The uploaded field.
   * @throws When the field cannot be sampled.
   */
  private uploadField(gl: WebGL2RenderingContext, image: HTMLImageElement): Field {
    const sample = document.createElement("canvas");
    [sample.width, sample.height] = SAMPLE_SIZE;
    const context = sample.getContext("2d", { willReadFrequently: true });
    if (!context) throw new Error("Field sampling unavailable");
    context.drawImage(image, 0, 0, sample.width, sample.height);
    const samples = context.getImageData(0, 0, sample.width, sample.height).data;
    // The bias adds to the on-screen level of detail, so the compact field needs more of it to keep the original's footprint.
    const bias = SOURCE_FIELD_BIAS + Math.log2(this.inputs.sourceWidth / image.naturalWidth);
    return { texture: this.upload(gl, 0, image), width: image.naturalWidth, height: image.naturalHeight, bias, samples };
  }

  /**
   * Measures a field's tone span beneath the current theme's veil.
   * @param samples - RGBA pixels of the field's small copy.
   * @returns Brightness mapped to zero ink, then brightness mapped to full ink.
   */
  private lumaRange(samples: Uint8ClampedArray) {
    const { color, opacity } = this.veil;
    const lumas: number[] = [];
    for (let index = 0; index < samples.length; index += 4) {
      const pixel = [0, 1, 2].map((channel) => {
        const value = (samples[index + channel] ?? 0) / 255;
        return value + ((color[channel] ?? 0) - value) * opacity;
      }) as unknown as Rgb;
      lumas.push(lumaOf(pixel));
    }
    return resolveLumaRange(lumas, this.colorTheme);
  }

  /**
   * Uploads, or reuses, the texture a preset samples, unless a newer update superseded this one.
   * @param gl - Overlay context.
   * @param preset - Preset that may supply a texture.
   * @param generation - Update that requested the texture.
   */
  private async presetTexture(gl: WebGL2RenderingContext, preset: DitherPreset, generation: number) {
    if (this.textures.has(preset.id)) return;
    const source = await preset.texture();
    if (source && generation === this.generation && !gl.isContextLost()) this.textures.set(preset.id, this.upload(gl, 1, source));
  }

  /**
   * Converts a computed CSS color to normalized sRGB.
   * @param value - Any color the browser can paint.
   * @returns Normalized components.
   */
  private rgb(value: string): Rgb {
    const sample = document.createElement("canvas");
    sample.width = sample.height = 1;
    // A CPU-backed canvas reads its pixel back without a synchronous round trip to the GPU.
    const context = sample.getContext("2d", { willReadFrequently: true });
    if (!context) return [0, 0, 0];
    context.fillStyle = value.trim();
    context.fillRect(0, 0, 1, 1);
    const [red = 0, green = 0, blue = 0] = context.getImageData(0, 0, 1, 1).data;
    return [red / 255, green / 255, blue / 255];
  }

  /** Reads the page, veil, and palette colors for the current color theme. */
  private readColors() {
    const style = getComputedStyle(this.canvas);
    this.page = this.rgb(style.getPropertyValue("--background"));
    this.veil = { color: this.rgb(style.getPropertyValue("--hero-surface")), opacity: Number(style.getPropertyValue("--hero-veil")) || 0 };
    this.ramp = resolveDitherRamp(this.inputs.palettes[this.colorTheme], this.veil.color, this.veil.opacity, this.colorTheme);
  }

  /** @returns The overlay's box and how far down it the hero's own edge falls. */
  private measure(): Layout {
    const rect = this.canvas.getBoundingClientRect();
    const hero = this.canvas.parentElement?.getBoundingClientRect();
    return { width: rect.width, height: rect.height, patternEnd: hero && rect.height > 0 ? Math.min(1, Math.max(0.5, (hero.bottom - rect.top) / rect.height)) : 1 };
  }

  /**
   * Renders one frame for the preset.
   * @param now - Clock in milliseconds that drives ambient motion.
   * @returns Whether a frame was drawn.
   */
  private draw(now: number) {
    const { gl, field, preset } = this;
    const program = preset ? this.programs.get(preset.id) : undefined;
    if (!gl || !program || !field || !preset) return false;
    const layout = this.layout ??= this.measure();
    if (!this.limits) {
      const viewport = gl.getParameter(gl.MAX_VIEWPORT_DIMS) as Int32Array;
      this.limits = [Number(gl.getParameter(gl.MAX_RENDERBUFFER_SIZE)), [Number(viewport[0]), Number(viewport[1])]];
    }
    const limits = this.limits;
    // Large high-density windows and deep zoom exceed the hero pixel budget; a whole-number fraction of the ratio, scaled up without smoothing, keeps cells even.
    const raster = [1, 2, 3, 4]
      .map((divisor) => resolveHeroRaster(layout.width, layout.height, (window.devicePixelRatio || 1) / divisor, ...limits))
      .find((candidate) => candidate !== null);
    if (!raster) return false;
    // Only a real change is written: the attribute swaps the canvas's scaling mode, which repaints everything composited above it.
    this.canvas.toggleAttribute("data-dither-scaled", raster.pixelRatio < window.devicePixelRatio - 0.01);
    if (this.canvas.width !== raster.width || this.canvas.height !== raster.height) {
      this.canvas.width = raster.width;
      this.canvas.height = raster.height;
    }
    const scale = raster.pixelRatio;
    const moving = !this.reducedMotion.matches;
    const { tone } = preset;
    let cache = this.locations.get(program);
    if (!cache) this.locations.set(program, cache = new Map<string, WebGLUniformLocation | null>());
    const known = cache;
    /**
     * Looks up a shader uniform once per program.
     * @param name - Uniform name.
     * @returns Its location, or null when the compiler removed it.
     */
    const uniform = (name: string) => {
      if (!known.has(name)) known.set(name, gl.getUniformLocation(program, name));
      return known.get(name) ?? null;
    };
    gl.viewport(0, 0, raster.width, raster.height);
    gl.useProgram(program);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, field.texture);
    gl.uniform1i(uniform("u_field"), 0);
    const texture = this.textures.get(preset.id);
    if (texture) {
      gl.activeTexture(gl.TEXTURE1);
      gl.bindTexture(gl.TEXTURE_2D, texture);
      gl.uniform1i(uniform("u_presetTexture"), 1);
    }
    gl.uniform2f(uniform("u_resolution"), raster.width, raster.height);
    gl.uniform2fv(uniform("u_crop"), new Float32Array(resolveHeroCover(layout.width, layout.height, field.width, field.height)));
    gl.uniform3fv(uniform("u_ramp[0]"), new Float32Array(this.ramp.flat()));
    gl.uniform3fv(uniform("u_pageColor"), new Float32Array(this.page));
    gl.uniform3fv(uniform("u_veilColor"), new Float32Array(this.veil.color));
    gl.uniform1f(uniform("u_veil"), this.veil.opacity);
    gl.uniform1f(uniform("u_lumaNear"), this.luma[0]);
    gl.uniform1f(uniform("u_lumaFar"), this.luma[1]);
    gl.uniform1f(uniform("u_fieldBias"), field.bias);
    gl.uniform1i(uniform("u_thin"), tone.fade === "thin" ? 1 : 0);
    gl.uniform1f(uniform("u_patternEnd"), layout.patternEnd);
    gl.uniform1f(uniform("u_cell"), Math.max(1, Math.round(tone.cell * scale)));
    gl.uniform1f(uniform("u_depth"), tone.depth);
    gl.uniform1f(uniform("u_contrast"), tone.contrast);
    gl.uniform1f(uniform("u_bias"), tone.bias);
    gl.uniform1f(uniform("u_strength"), tone.strength);
    gl.uniform1f(uniform("u_time"), now / 1000 * tone.tide.speed);
    gl.uniform1f(uniform("u_tide"), moving ? tone.tide.amount : 0);
    gl.uniform1f(uniform("u_arrival"), this.arrival(now));
    // Once every cell is drawn the canvas is opaque, and the still field beneath it can stop painting.
    this.canvas.toggleAttribute("data-dither-settled", this.arrived);
    for (const [name, value] of Object.entries(preset.uniforms(moving))) gl.uniform1f(uniform(name), value);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    return true;
  }

  /** Frees GPU resources but keeps the context, which a remounted renderer on the same canvas reuses. */
  private release() {
    const gl = this.gl;
    if (gl && !gl.isContextLost()) {
      this.fields.forEach((field) => { gl.deleteTexture(field.texture); });
      this.textures.forEach((texture) => { gl.deleteTexture(texture); });
      this.programs.forEach((program) => { gl.deleteProgram(program); });
    }
    this.field = null;
    this.fields.clear();
    this.loading.clear();
    this.textures.clear();
    this.programs.clear();
    this.compiling.clear();
    this.locations.clear();
    this.limits = null;
  }
}
