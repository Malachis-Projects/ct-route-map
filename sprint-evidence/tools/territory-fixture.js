// Made-up jobs for the SCRUM-40 checks: 39 jobs on 21 real streets in nine towns around Hartford, Connecticut.
// The places are points on real streets (snapped to the road by the public routing service). The customers, the house
// numbers and the minutes on site are made up.
const SHOP = {"name": "Shop", "address": "550 Main Street, Hartford", "lat": 41.76255, "lng": -72.67346};
const JOBS = [
  {"name": "Abbott residence", "address": "10 Saunders Street, East Hartford", "mins": 30, "lat": 41.767037, "lng": -72.642292},
  {"name": "Barros residence", "address": "17 Saunders Street, East Hartford", "mins": 30, "lat": 41.767209, "lng": -72.641008},
  {"name": "Chen residence", "address": "24 Douglas Road, Glastonbury", "mins": 20, "lat": 41.707749, "lng": -72.60607},
  {"name": "Dawson Dental", "address": "31 Douglas Road, Glastonbury", "mins": 45, "lat": 41.707928, "lng": -72.604791},
  {"name": "Eze residence", "address": "38 Main Street, Glastonbury", "mins": 30, "lat": 41.70894, "lng": -72.608115},
  {"name": "Fontaine Auto Body", "address": "45 Main Street, Glastonbury", "mins": 25, "lat": 41.710929, "lng": -72.608205},
  {"name": "Garza residence", "address": "52 Main Street, Glastonbury", "mins": 30, "lat": 41.711878, "lng": -72.60845},
  {"name": "Haddad Bakery", "address": "59 Willow Green Lane, Glastonbury", "mins": 20, "lat": 41.705003, "lng": -72.609561},
  {"name": "Ito residence", "address": "66 Arch Street, Hartford", "mins": 40, "lat": 41.762359, "lng": -72.673522},
  {"name": "Jensen residence", "address": "73 Hudson Street, Hartford", "mins": 30, "lat": 41.762172, "lng": -72.676634},
  {"name": "Kaur Hardware", "address": "80 Main Street, Hartford", "mins": 25, "lat": 41.765606, "lng": -72.673426},
  {"name": "Lindqvist residence", "address": "87 Main Street, Hartford", "mins": 30, "lat": 41.766558, "lng": -72.67318},
  {"name": "Moreno residence", "address": "94 Main Street, Hartford", "mins": 30, "lat": 41.767551, "lng": -72.673128},
  {"name": "Novak residence", "address": "101 Linden Street, Manchester", "mins": 30, "lat": 41.773688, "lng": -72.523088},
  {"name": "Okonkwo residence", "address": "108 Linden Street, Manchester", "mins": 20, "lat": 41.774665, "lng": -72.523264},
  {"name": "Park Dental", "address": "115 Madison Street, Manchester", "mins": 45, "lat": 41.776292, "lng": -72.519757},
  {"name": "Quinn residence", "address": "122 Valley Street, Manchester", "mins": 30, "lat": 41.775327, "lng": -72.525829},
  {"name": "Rossi Auto Body", "address": "129 Hartt Lane, Newington", "mins": 25, "lat": 41.69686, "lng": -72.727054},
  {"name": "Sato residence", "address": "136 Mazzacolli Way, Newington", "mins": 30, "lat": 41.696404, "lng": -72.72877},
  {"name": "Tran Bakery", "address": "143 Willard Avenue, Newington", "mins": 20, "lat": 41.693036, "lng": -72.732365},
  {"name": "Udoka residence", "address": "150 Willard Avenue, Newington", "mins": 40, "lat": 41.695033, "lng": -72.733021},
  {"name": "Vargas residence", "address": "157 Willard Avenue, Newington", "mins": 30, "lat": 41.69586, "lng": -72.733297},
  {"name": "Weiss Hardware", "address": "164 Old Main Street, Rocky Hill", "mins": 25, "lat": 41.668244, "lng": -72.637142},
  {"name": "Xu residence", "address": "171 Old Main Street, Rocky Hill", "mins": 30, "lat": 41.669058, "lng": -72.637845},
  {"name": "Young residence", "address": "178 Old Main Street, Rocky Hill", "mins": 30, "lat": 41.670188, "lng": -72.638831},
  {"name": "Zeller residence", "address": "185 Old Main Street, Rocky Hill", "mins": 30, "lat": 41.671159, "lng": -72.639673},
  {"name": "Arnold residence", "address": "12 Washington Street, Rocky Hill", "mins": 20, "lat": 41.666995, "lng": -72.635723},
  {"name": "Bishop Dental", "address": "19 Boulevard, West Hartford", "mins": 45, "lat": 41.756328, "lng": -72.743389},
  {"name": "Castillo residence", "address": "26 Boulevard, West Hartford", "mins": 30, "lat": 41.756425, "lng": -72.740753},
  {"name": "Delgado Auto Body", "address": "33 Boulevard, West Hartford", "mins": 25, "lat": 41.756439, "lng": -72.74208},
  {"name": "Evans residence", "address": "40 Ellsworth Road, West Hartford", "mins": 30, "lat": 41.758212, "lng": -72.744903},
  {"name": "Fischer Bakery", "address": "47 Ellsworth Road, West Hartford", "mins": 20, "lat": 41.758228, "lng": -72.743571},
  {"name": "Grant residence", "address": "54 Church Street, Wethersfield", "mins": 40, "lat": 41.711599, "lng": -72.668369},
  {"name": "Hughes residence", "address": "61 Church Street, Wethersfield", "mins": 30, "lat": 41.71181, "lng": -72.667264},
  {"name": "Iyer Hardware", "address": "68 Church Street, Wethersfield", "mins": 25, "lat": 41.712021, "lng": -72.666159},
  {"name": "Jacobs residence", "address": "75 Stillman Walk, Wethersfield", "mins": 30, "lat": 41.715752, "lng": -72.663502},
  {"name": "Keller residence", "address": "82 Batchelder Road, Windsor", "mins": 30, "lat": 41.848361, "lng": -72.643578},
  {"name": "Lam residence", "address": "89 Phelps Street, Windsor", "mins": 30, "lat": 41.854435, "lng": -72.642468},
  {"name": "Mills residence", "address": "96 Phelps Street, Windsor", "mins": 20, "lat": 41.854812, "lng": -72.643589}
];
const jobsCsv = (jobs = JOBS) => 'name,address,minutes,lat,lng\n' + [SHOP, ...jobs].map(j => `${j.name},"${j.address}",${j.mins || ''},${j.lat},${j.lng}`).join('\n') + '\n';
module.exports = { SHOP, JOBS, jobsCsv };
