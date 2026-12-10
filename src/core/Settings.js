const KEY = 'deadweight-settings';
const defaults = { quality: "medium", volume: 0.7, showStats: false };
export const Settings = {
  data: { ...defaults },
  load() { try { Object.assign(this.data, JSON.parse(localStorage.getItem(KEY) || '{}')); } catch (e) {} return this.data; },
  save() { try { localStorage.setItem(KEY, JSON.stringify(this.data)); } catch (e) {} },
};
export const QUALITY = {
  low:    { pixelRatio: 1,   shadows: false, shadowMap: 1024, post: false, ao: false, bloom: false, grass: 2500, trees: 40 },
  medium: { pixelRatio: 1.25, shadows: true, shadowMap: 2048, post: true,  ao: false, bloom: true,  grass: 6000, trees: 70 },
  high:   { pixelRatio: 1.5, shadows: true,  shadowMap: 2048, post: true,  ao: true,  bloom: true,  grass: 10000, trees: 100 },
};
