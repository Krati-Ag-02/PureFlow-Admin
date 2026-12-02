// Template used ONLY for the on-screen preview. The real AI caption (Gemini) comes from the n8n workflow.
const TAGS = {
  ro: ['ROWaterPurifier', 'PureWater'], uv: ['UVPurifier', 'SafeWater'], uf: ['UFPurifier', 'CleanWater'], gravity: ['GravityPurifier', 'NoElectricity'],
  undersink: ['UnderSinkPurifier', 'KitchenUpgrade'], dispensers: ['WaterDispenser', 'HotAndCold'], pumps: ['BoosterPump', 'WaterPressure'],
  commercial: ['CommercialRO', 'WaterPlant'], accessories: ['FilterReplacement', 'SpareParts'],
};

export function previewPost(p) {
  const tags = [...(TAGS[p.category] || ['WaterPurifier']), 'PureFlow', 'HealthyHydration', 'CleanDrinkingWater', 'MadeForIndia', 'WaterPurifier', 'HomeEssentials'];
  const unique = [...new Set(tags)].map((t) => '#' + t);
  const caption = `${p.name}: ${p.tech ? p.tech + ' for ' : 'built for '}clean, great-tasting water every day. 💧 Shop it now in the PureFlow app.`;
  return { caption, hashtags: unique, full: `${caption}\n\n${unique.join(' ')}` };
}
