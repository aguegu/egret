// Fuzhou: the old city, the Min's fork and its islands.
// Places: OpenStreetMap's positions, [lat, lon].
export default {
  slug: 'fuzhou',
  name: 'Fuzhou',
  local: '福州',
  note: 'the Min River, its islands and the old lanes',
  centre: [26.075, 119.305],
  half: 5600, // metres from the centre to each edge
  // the old quarters: low houses with dark tiled roofs, [lat, lon, radius in metres]
  old: [
    [26.0851, 119.2920, 330],
    [26.0555, 119.3010, 260],
  ],
  places: [
    { name: 'Three Lanes and Seven Alleys', local: '三坊七巷', at: [26.08510, 119.29198] },
    { name: 'West Lake', local: '西湖', at: [26.09731, 119.28351] },
    { name: 'Hualin Temple', local: '华林寺', at: [26.10349, 119.29201] },
    { name: 'Yushan Hill', local: '于山', at: [26.08134, 119.30339] },
    { name: 'Wushan Hill', local: '乌山', at: [26.07804, 119.28962] },
    { name: 'Xichan Temple', local: '西禅寺', at: [26.07480, 119.27117] },
    { name: 'Shangxiahang', local: '上下杭', at: [26.05594, 119.30310] },
    { name: 'Zhongzhou Island', local: '中洲岛', at: [26.05090, 119.30822] },
    { name: 'Yantai Hill', local: '烟台山', at: [26.04815, 119.31090] },
    { name: 'Jinji Hill', local: '金鸡山', at: [26.10494, 119.32044] },
    { name: 'Fuzhou Railway Station', local: '福州站', at: [26.11241, 119.31283] },
  ],
};
