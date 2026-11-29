// A made-up door list on real streets of Federal Hill in Bristol, Connecticut (a hilly neighbourhood) for the SCRUM-38 checks.
// The street lines and the door positions along them come from the public walking router (Valhalla, on OpenStreetMap data).
// The house numbers are made up.
const PARK = {"name": "Where you parked", "address": "Valley Street, Bristol", "lat": 41.676126, "lng": -72.948058};
const DOORS = [
  {"address": "5 Valley Street, Bristol", "lat": 41.676416, "lng": -72.948109},
  {"address": "9 Valley Street, Bristol", "lat": 41.676223, "lng": -72.948075},
  {"address": "13 Valley Street, Bristol", "lat": 41.67603, "lng": -72.948041},
  {"address": "17 Valley Street, Bristol", "lat": 41.675837, "lng": -72.948007},
  {"address": "12 Center Street, Bristol", "lat": 41.675875, "lng": -72.946939},
  {"address": "18 Center Street, Bristol", "lat": 41.675949, "lng": -72.946334},
  {"address": "24 Center Street, Bristol", "lat": 41.676027, "lng": -72.945729},
  {"address": "30 Center Street, Bristol", "lat": 41.676104, "lng": -72.945125},
  {"address": "38 Center Street, Bristol", "lat": 41.676169, "lng": -72.944518},
  {"address": "44 Center Street, Bristol", "lat": 41.676242, "lng": -72.943912},
  {"address": "52 Center Street, Bristol", "lat": 41.676315, "lng": -72.943306},
  {"address": "60 Center Street, Bristol", "lat": 41.676386, "lng": -72.942701},
  {"address": "66 Center Street, Bristol", "lat": 41.67646, "lng": -72.942095},
  {"address": "74 Center Street, Bristol", "lat": 41.676546, "lng": -72.941493},
  {"address": "82 Center Street, Bristol", "lat": 41.67665, "lng": -72.940895},
  {"address": "90 Center Street, Bristol", "lat": 41.676754, "lng": -72.940299},
  {"address": "8 Bellevue Avenue, Bristol", "lat": 41.6752, "lng": -72.940494},
  {"address": "14 Bellevue Avenue, Bristol", "lat": 41.675635, "lng": -72.940579},
  {"address": "20 Bellevue Avenue, Bristol", "lat": 41.676069, "lng": -72.940673},
  {"address": "26 Bellevue Avenue, Bristol", "lat": 41.676503, "lng": -72.940767},
  {"address": "32 Bellevue Avenue, Bristol", "lat": 41.676929, "lng": -72.940885},
  {"address": "38 Bellevue Avenue, Bristol", "lat": 41.677368, "lng": -72.940856},
  {"address": "44 Bellevue Avenue, Bristol", "lat": 41.677806, "lng": -72.940812},
  {"address": "3 Maple Court, Bristol", "lat": 41.680344, "lng": -72.941144},
  {"address": "7 Maple Court, Bristol", "lat": 41.680379, "lng": -72.940785},
  {"address": "11 Maple Court, Bristol", "lat": 41.680579, "lng": -72.940613},
  {"address": "15 Maple Court, Bristol", "lat": 41.680654, "lng": -72.940274},
  {"address": "101 Federal Street, Bristol", "lat": 41.681089, "lng": -72.946341},
  {"address": "105 Federal Street, Bristol", "lat": 41.680961, "lng": -72.946085},
  {"address": "109 Federal Street, Bristol", "lat": 41.680833, "lng": -72.945829},
  {"address": "113 Federal Street, Bristol", "lat": 41.680705, "lng": -72.945572},
  {"address": "117 Federal Street, Bristol", "lat": 41.680576, "lng": -72.945316},
  {"address": "121 Federal Street, Bristol", "lat": 41.680449, "lng": -72.94506},
  {"address": "125 Federal Street, Bristol", "lat": 41.680341, "lng": -72.944789},
  {"address": "131 Federal Street, Bristol", "lat": 41.680267, "lng": -72.944497},
  {"address": "135 Federal Street, Bristol", "lat": 41.680207, "lng": -72.9442},
  {"address": "202 Maple Street, Bristol", "lat": 41.679171, "lng": -72.941107},
  {"address": "206 Maple Street, Bristol", "lat": 41.678978, "lng": -72.941048},
  {"address": "210 Maple Street, Bristol", "lat": 41.678786, "lng": -72.940989}
];
const STREETS = [{"name": "Valley Street", "city": "Bristol", "line": [[41.676488, -72.948122], [41.67583, -72.948006], [41.675765, -72.947994]]}, {"name": "Center Street", "city": "Bristol", "line": [[41.675765, -72.947994], [41.675801, -72.947605], [41.675821, -72.947416], [41.67585, -72.94716], [41.675878, -72.946916], [41.675881, -72.946886], [41.675899, -72.946729], [41.675917, -72.946586], [41.676023, -72.945763], [41.676038, -72.945643], [41.676098, -72.945178], [41.676106, -72.945101], [41.676117, -72.94499], [41.676131, -72.944848], [41.676216, -72.944116], [41.676225, -72.94404], [41.676235, -72.943962], [41.676261, -72.943765], [41.676416, -72.942444], [41.676423, -72.942373], [41.676437, -72.942261], [41.676536, -72.941551], [41.676637, -72.94096], [41.676648, -72.940902], [41.676666, -72.940825], [41.676673, -72.940739], [41.676849, -72.939785], [41.676869, -72.939684], [41.676886, -72.939613], [41.676904, -72.93955], [41.676928, -72.93948], [41.676941, -72.939456], [41.676956, -72.939432], [41.676992, -72.939384], [41.67702, -72.939347], [41.677035, -72.939324]]}, {"name": "Bellevue Avenue", "city": "Bristol", "line": [[41.674952, -72.940445], [41.675535, -72.940559], [41.675576, -72.940567], [41.675808, -72.940616], [41.676572, -72.940782], [41.676606, -72.940798], [41.676666, -72.940825], [41.676718, -72.940857], [41.676774, -72.940871], [41.676919, -72.940885], [41.677077, -72.940884], [41.677267, -72.940866], [41.677839, -72.940809], [41.678056, -72.940781]]}, {"name": "Maple Court", "city": "Bristol", "line": [[41.680311, -72.941373], [41.680342, -72.94116], [41.680382, -72.940846], [41.680375, -72.940723], [41.680443, -72.940654], [41.680591, -72.940609], [41.680624, -72.940493], [41.680675, -72.940123], [41.680685, -72.940044]]}, {"name": "Federal Street", "city": "Bristol", "line": [[41.68123, -72.946465], [41.681177, -72.946451], [41.681106, -72.946375], [41.680917, -72.945998], [41.680768, -72.945699], [41.680611, -72.945385], [41.680533, -72.94523], [41.680514, -72.945192], [41.680373, -72.944906], [41.680296, -72.944621], [41.680261, -72.944469], [41.680161, -72.943973]]}, {"name": "Maple Street", "city": "Bristol", "line": [[41.679253, -72.941132], [41.678704, -72.940964]]}];
const doorCsv = (doors = DOORS) => 'name,address,minutes,lat,lng\n' + [PARK, ...doors].map(d => `${d.name || ''},"${d.address}",,${d.lat},${d.lng}`).join('\n') + '\n';
module.exports = { PARK, DOORS, STREETS, doorCsv };
