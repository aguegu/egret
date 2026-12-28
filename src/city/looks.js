// The colours, by day and by night: the ground's in the packed picture's
// order (land, built, grass, park, wood, sand, rock, pitch, path, street, avenue,
// rail, water, plot); the haze is the scene's (components/PlaneScene.vue).
export const LOOKS = {
  day: {
    haze: '#cfe9f7',
    inks: ['#a63d1c', '#14639a', '#2f6b3a', '#7a3f6d', '#2f7a34'],
    halo: '#fffdf5',
    ground: ['#e3dcc6', '#e9dfca', '#a9c98a', '#93bf7d', '#6fa06a', '#ecdcae', '#c9bfa8', '#c98f6b', '#f1e9d6', '#fbf7ec', '#fffdf5', '#a59c90', '#5fb7a4', '#cbb997'],
    walls: ['#fbf3e2', '#f3e2c8', '#e6e4dc', '#eccdb6', '#d7e0dc', '#f6ead6', '#dcc9b4', '#c9d8d6', '#f4efe6'],
    roofs: ['#f3e9d6', '#e6cfae', '#d2d3cd', '#d99a7c', '#b9cdca', '#efe0c6', '#c58f74', '#a9c2c4', '#6d7273'],
    trees: ['#5f9a5e', '#76ab62', '#4c8757'],
    deep: '#3f9c92',
    foam: '#cfeadd',
    shade: '#5c6f8c',
    light: 1,
    lamps: 0,
  },
  night: {
    haze: '#22395a',
    inks: ['#ffc27a', '#8fd0ff', '#a8e6ae', '#f0b8e4', '#9be08f'],
    halo: '#14263a',
    ground: ['#2c4356', '#30475a', '#264a4b', '#234848', '#1c3c40', '#4a5560', '#3a4a58', '#3d4656', '#54616b', '#8a7a5c', '#d0a45e', '#33414f', '#16384a', '#3f5870'],
    walls: ['#4a6076', '#465a70', '#50647a', '#4d586c', '#435b70', '#526478', '#46566a', '#3f586c', '#566476'],
    roofs: ['#3b5166', '#374c62', '#41566b', '#40495c', '#344e62', '#42566a', '#394a5e', '#304a5e', '#2b3a49'],
    trees: ['#235048', '#2a5a4c', '#1d463f'],
    deep: '#0f2c40',
    foam: '#3f6f7c',
    shade: '#0c1828',
    light: 0.9,
    lamps: 1,
  },
};
