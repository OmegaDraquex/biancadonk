export type CollectibleCategory = 'painting' | 'mathematician' | 'scientist' | 'inventor';

export interface CollectibleCard {
  id: string;
  title: string;
  subtitle: string;
  category: CollectibleCategory;
  year: string;
  license: string;
  commonsFile: string;
  commonsUrl: string;
  sha1: string;
}

export const COLLECTIBLES: CollectibleCard[] = [
  {
    "id": "starry_night",
    "title": "The Starry Night",
    "subtitle": "Vincent van Gogh",
    "category": "painting",
    "year": "1889",
    "license": "Public domain",
    "commonsFile": "Van_Gogh_-_Starry_Night_-_Google_Art_Project.jpg",
    "commonsUrl": "https://commons.wikimedia.org/wiki/File:Van_Gogh_-_Starry_Night_-_Google_Art_Project.jpg",
    "sha1": "a30c898dd28cc5ff3945ce2bd19872b884db3d6e"
  },
  {
    "id": "great_wave",
    "title": "The Great Wave",
    "subtitle": "Katsushika Hokusai",
    "category": "painting",
    "year": "1831",
    "license": "Public domain",
    "commonsFile": "Tsunami_by_hokusai_19th_century.jpg",
    "commonsUrl": "https://commons.wikimedia.org/wiki/File:Tsunami_by_hokusai_19th_century.jpg",
    "sha1": "a775ca25c2f124ff8d8873a43032eb3af01c84cd"
  },
  {
    "id": "mona_lisa",
    "title": "Mona Lisa",
    "subtitle": "Leonardo da Vinci",
    "category": "painting",
    "year": "1503",
    "license": "Public domain",
    "commonsFile": "Mona_Lisa,_by_Leonardo_da_Vinci,_from_C2RMF_retouched.jpg",
    "commonsUrl": "https://commons.wikimedia.org/wiki/File:Mona_Lisa%2C_by_Leonardo_da_Vinci%2C_from_C2RMF_retouched.jpg",
    "sha1": "7e3d6bda1c0a7ce78a0fb64938a9ba76a00be38f"
  },
  {
    "id": "pearl_earring",
    "title": "Girl with a Pearl Earring",
    "subtitle": "Johannes Vermeer",
    "category": "painting",
    "year": "1665",
    "license": "Public domain",
    "commonsFile": "1665_Girl_with_a_Pearl_Earring.jpg",
    "commonsUrl": "https://commons.wikimedia.org/wiki/File:1665_Girl_with_a_Pearl_Earring.jpg",
    "sha1": "606218ca7a1e07683f8eb6ae1e28412fe30e709f"
  },
  {
    "id": "school_of_athens",
    "title": "The School of Athens",
    "subtitle": "Raphael",
    "category": "painting",
    "year": "1511",
    "license": "Public domain",
    "commonsFile": "\"The_School_of_Athens\"_by_Raffaello_Sanzio_da_Urbino.jpg",
    "commonsUrl": "https://commons.wikimedia.org/wiki/File:%22The_School_of_Athens%22_by_Raffaello_Sanzio_da_Urbino.jpg",
    "sha1": "b09b5e8d0b075f57c3166b6e18b861cd2d8aad9b"
  },
  {
    "id": "wanderer_fog",
    "title": "Wanderer above the Sea of Fog",
    "subtitle": "Caspar David Friedrich",
    "category": "painting",
    "year": "1818",
    "license": "Public domain",
    "commonsFile": "Caspar_David_Friedrich_-_Wanderer_above_the_sea_of_fog.jpg",
    "commonsUrl": "https://commons.wikimedia.org/wiki/File:Caspar_David_Friedrich_-_Wanderer_above_the_sea_of_fog.jpg",
    "sha1": "e176092ae964f9971410de53f8e5dab291f77ffe"
  },
  {
    "id": "night_watch",
    "title": "The Night Watch",
    "subtitle": "Rembrandt",
    "category": "painting",
    "year": "1642",
    "license": "Public domain",
    "commonsFile": "The_Night_Watch_-_HD.jpg",
    "commonsUrl": "https://commons.wikimedia.org/wiki/File:The_Night_Watch_-_HD.jpg",
    "sha1": "dbc6f1a021e63df8b347151ad5e04fe7f55ea302"
  },
  {
    "id": "water_lilies",
    "title": "Water Lilies",
    "subtitle": "Claude Monet",
    "category": "painting",
    "year": "1906",
    "license": "Public domain",
    "commonsFile": "Claude_Monet_-_Water_Lilies_-_1906,_Ryerson.jpg",
    "commonsUrl": "https://commons.wikimedia.org/wiki/File:Claude_Monet_-_Water_Lilies_-_1906%2C_Ryerson.jpg",
    "sha1": "326f685db0b2d345321426e64d2e253e4fccd6bb"
  },
  {
    "id": "birth_of_venus",
    "title": "The Birth of Venus",
    "subtitle": "Sandro Botticelli",
    "category": "painting",
    "year": "1485",
    "license": "Public domain",
    "commonsFile": "Sandro_Botticelli_-_La_nascita_di_Venere_-_Google_Art_Project_-_edited.jpg",
    "commonsUrl": "https://commons.wikimedia.org/wiki/File:Sandro_Botticelli_-_La_nascita_di_Venere_-_Google_Art_Project_-_edited.jpg",
    "sha1": "8e1ef93d5c359187f931cad85ab2609cd87cac8c"
  },
  {
    "id": "the_scream",
    "title": "The Scream",
    "subtitle": "Edvard Munch",
    "category": "painting",
    "year": "1893",
    "license": "Public domain",
    "commonsFile": "Edvard_Munch,_1893,_The_Scream,_oil,_tempera_and_pastel_on_cardboard,_91_x_73_cm,_National_Gallery_of_Norway.jpg",
    "commonsUrl": "https://commons.wikimedia.org/wiki/File:Edvard_Munch%2C_1893%2C_The_Scream%2C_oil%2C_tempera_and_pastel_on_cardboard%2C_91_x_73_cm%2C_National_Gallery_of_Norway.jpg",
    "sha1": "21833e6cfe0fcd1ce14ffa7bb5872b309446d03a"
  },
  {
    "id": "las_meninas",
    "title": "Las Meninas",
    "subtitle": "Diego Velázquez",
    "category": "painting",
    "year": "1656",
    "license": "Public domain",
    "commonsFile": "Las_Meninas,_by_Diego_Velázquez,_from_Prado_in_Google_Earth.jpg",
    "commonsUrl": "https://commons.wikimedia.org/wiki/File:Las_Meninas%2C_by_Diego_Vel%C3%A1zquez%2C_from_Prado_in_Google_Earth.jpg",
    "sha1": "0684fd2256810460987ef940e4c7a437ac6338a4"
  },
  {
    "id": "grande_jatte",
    "title": "La Grande Jatte",
    "subtitle": "Georges Seurat",
    "category": "painting",
    "year": "1884",
    "license": "Public domain",
    "commonsFile": "A_Sunday_on_La_Grande_Jatte,_Georges_Seurat,_1884.jpg",
    "commonsUrl": "https://commons.wikimedia.org/wiki/File:A_Sunday_on_La_Grande_Jatte%2C_Georges_Seurat%2C_1884.jpg",
    "sha1": "03226aabafb0bd8e895425df6bacdc1e294bab5c"
  },
  {
    "id": "euler",
    "title": "Leonhard Euler",
    "subtitle": "Mathematician",
    "category": "mathematician",
    "year": "1753",
    "license": "Public domain",
    "commonsFile": "Leonhard_Euler.jpg",
    "commonsUrl": "https://commons.wikimedia.org/wiki/File:Leonhard_Euler.jpg",
    "sha1": "70f58941515ea2b4374c6a79d8041dcd85651e45"
  },
  {
    "id": "gauss",
    "title": "Carl Friedrich Gauss",
    "subtitle": "Mathematician",
    "category": "mathematician",
    "year": "1840",
    "license": "Public domain",
    "commonsFile": "Carl_Friedrich_Gauss_1840_by_Jensen.jpg",
    "commonsUrl": "https://commons.wikimedia.org/wiki/File:Carl_Friedrich_Gauss_1840_by_Jensen.jpg",
    "sha1": "9846b0c13a8855cde391bb15fa4501986013f5c4"
  },
  {
    "id": "noether",
    "title": "Emmy Noether",
    "subtitle": "Mathematician",
    "category": "mathematician",
    "year": "c.1915",
    "license": "Public domain",
    "commonsFile": "Noether.jpg",
    "commonsUrl": "https://commons.wikimedia.org/wiki/File:Noether.jpg",
    "sha1": "b23608c3e4fc08280547974c761ffe75c4f560de"
  },
  {
    "id": "ramanujan",
    "title": "Srinivasa Ramanujan",
    "subtitle": "Mathematician",
    "category": "mathematician",
    "year": "c.1919",
    "license": "Public domain",
    "commonsFile": "Srinivasa_Ramanujan_-_OPC_-_1.jpg",
    "commonsUrl": "https://commons.wikimedia.org/wiki/File:Srinivasa_Ramanujan_-_OPC_-_1.jpg",
    "sha1": "c965489be7f5bb52841a4b131c011fc7215c47f0"
  },
  {
    "id": "lovelace",
    "title": "Ada Lovelace",
    "subtitle": "Mathematician",
    "category": "mathematician",
    "year": "c.1840",
    "license": "Public domain",
    "commonsFile": "Ada_Lovelace_portrait.jpg",
    "commonsUrl": "https://commons.wikimedia.org/wiki/File:Ada_Lovelace_portrait.jpg",
    "sha1": "894ef261c315a1b0a673da4610cbb77700d26fc5"
  },
  {
    "id": "newton",
    "title": "Isaac Newton",
    "subtitle": "Mathematician & Physicist",
    "category": "mathematician",
    "year": "1689",
    "license": "Public domain",
    "commonsFile": "Portrait_of_Sir_Isaac_Newton,_1689.jpg",
    "commonsUrl": "https://commons.wikimedia.org/wiki/File:Portrait_of_Sir_Isaac_Newton%2C_1689.jpg",
    "sha1": "be802d3be11d519ec2762605eecd2bb9025f76f6"
  },
  {
    "id": "riemann",
    "title": "Bernhard Riemann",
    "subtitle": "Mathematician",
    "category": "mathematician",
    "year": "1863",
    "license": "Public domain",
    "commonsFile": "Georg_Friedrich_Bernhard_Riemann.jpeg",
    "commonsUrl": "https://commons.wikimedia.org/wiki/File:Georg_Friedrich_Bernhard_Riemann.jpeg",
    "sha1": "264c7e5c2e0387fdb35fe2c088f26a0dd3a8f9b4"
  },
  {
    "id": "galois",
    "title": "Évariste Galois",
    "subtitle": "Mathematician",
    "category": "mathematician",
    "year": "c.1830",
    "license": "Public domain",
    "commonsFile": "Evariste_galois.jpg",
    "commonsUrl": "https://commons.wikimedia.org/wiki/File:Evariste_galois.jpg",
    "sha1": "54e1f754e73b910838f74f73a6468f3979baa402"
  },
  {
    "id": "archimedes",
    "title": "Archimedes",
    "subtitle": "Mathematician",
    "category": "mathematician",
    "year": "1620",
    "license": "Public domain",
    "commonsFile": "Domenico-Fetti_Archimedes_1620.jpg",
    "commonsUrl": "https://commons.wikimedia.org/wiki/File:Domenico-Fetti_Archimedes_1620.jpg",
    "sha1": "0adcdeb39b4d652cb304476ea59ce48e9a440a02"
  },
  {
    "id": "germain",
    "title": "Sophie Germain",
    "subtitle": "Mathematician",
    "category": "mathematician",
    "year": "1831",
    "license": "Public domain",
    "commonsFile": "Germain.jpeg",
    "commonsUrl": "https://commons.wikimedia.org/wiki/File:Germain.jpeg",
    "sha1": "38f1010be378cdf939773815e43dd99dd9a2933e"
  },
  {
    "id": "curie",
    "title": "Marie Curie",
    "subtitle": "Physicist & Chemist",
    "category": "scientist",
    "year": "1920",
    "license": "Public domain",
    "commonsFile": "Marie_Curie_c._1920s.jpg",
    "commonsUrl": "https://commons.wikimedia.org/wiki/File:Marie_Curie_c._1920s.jpg",
    "sha1": "9d1a1b97de5ee0e1f38abfab8793fe9affc66f78"
  },
  {
    "id": "planck",
    "title": "Max Planck",
    "subtitle": "Physicist",
    "category": "scientist",
    "year": "1918",
    "license": "Public domain",
    "commonsFile": "Max_Planck_1933.jpg",
    "commonsUrl": "https://commons.wikimedia.org/wiki/File:Max_Planck_1933.jpg",
    "sha1": "22fc65aeba9ae9a1822b91d575df30dd53140711"
  },
  {
    "id": "meitner",
    "title": "Lise Meitner",
    "subtitle": "Physicist",
    "category": "scientist",
    "year": "c.1906",
    "license": "Public domain",
    "commonsFile": "Lise_Meitner12.jpg",
    "commonsUrl": "https://commons.wikimedia.org/wiki/File:Lise_Meitner12.jpg",
    "sha1": "96a51a5d3ad11ec1c66e4d10d799e97023147d01"
  },
  {
    "id": "darwin",
    "title": "Charles Darwin",
    "subtitle": "Naturalist",
    "category": "scientist",
    "year": "1881",
    "license": "Public domain",
    "commonsFile": "Charles_Darwin_seated_crop.jpg",
    "commonsUrl": "https://commons.wikimedia.org/wiki/File:Charles_Darwin_seated_crop.jpg",
    "sha1": "fc50271e17752bd96d2d4ae368bd193d98db99bf"
  },
  {
    "id": "galileo",
    "title": "Galileo Galilei",
    "subtitle": "Astronomer",
    "category": "scientist",
    "year": "1636",
    "license": "Public domain",
    "commonsFile": "Justus_Sustermans_-_Portrait_of_Galileo_Galilei,_1636.jpg",
    "commonsUrl": "https://commons.wikimedia.org/wiki/File:Justus_Sustermans_-_Portrait_of_Galileo_Galilei%2C_1636.jpg",
    "sha1": "93dc7f3fd3ef4d748437f51e8b4e0c39d2cc5e59"
  },
  {
    "id": "faraday",
    "title": "Michael Faraday",
    "subtitle": "Physicist & Chemist",
    "category": "scientist",
    "year": "c.1861",
    "license": "Public domain",
    "commonsFile": "Faraday-Millikan-Gale-1913.jpg",
    "commonsUrl": "https://commons.wikimedia.org/wiki/File:Faraday-Millikan-Gale-1913.jpg",
    "sha1": "28883ec7aeb4174c90444f3066f7e0b6b64e91fa"
  },
  {
    "id": "maxwell",
    "title": "James Clerk Maxwell",
    "subtitle": "Physicist",
    "category": "scientist",
    "year": "c.1870",
    "license": "Public domain",
    "commonsFile": "James_Clerk_Maxwell.png",
    "commonsUrl": "https://commons.wikimedia.org/wiki/File:James_Clerk_Maxwell.png",
    "sha1": "80e32b13ad01505da5958a97e0e5f40e77433c3c"
  },
  {
    "id": "pasteur",
    "title": "Louis Pasteur",
    "subtitle": "Microbiologist",
    "category": "scientist",
    "year": "1878",
    "license": "Public domain",
    "commonsFile": "Louis_Pasteur,_foto_av_Paul_Nadar,_Crisco_edit.jpg",
    "commonsUrl": "https://commons.wikimedia.org/wiki/File:Louis_Pasteur%2C_foto_av_Paul_Nadar%2C_Crisco_edit.jpg",
    "sha1": "e778b02dcd8156ad977c423a0b8d229de8f7d0cd"
  },
  {
    "id": "mendeleev",
    "title": "Dmitri Mendeleev",
    "subtitle": "Chemist",
    "category": "scientist",
    "year": "1897",
    "license": "Public domain",
    "commonsFile": "DIMendeleevCab.jpg",
    "commonsUrl": "https://commons.wikimedia.org/wiki/File:DIMendeleevCab.jpg",
    "sha1": "9cc41e8caa9f870a6e89289cadcd33c00b58e4b0"
  },
  {
    "id": "tesla",
    "title": "Nikola Tesla",
    "subtitle": "Inventor",
    "category": "inventor",
    "year": "1890",
    "license": "Public domain",
    "commonsFile": "N.Tesla.JPG",
    "commonsUrl": "https://commons.wikimedia.org/wiki/File:N.Tesla.JPG",
    "sha1": "15e5e7154b86e174b277544cc47666805cbab7d7"
  },
  {
    "id": "edison",
    "title": "Thomas Edison",
    "subtitle": "Inventor",
    "category": "inventor",
    "year": "1922",
    "license": "Public domain",
    "commonsFile": "Thomas_Edison2.jpg",
    "commonsUrl": "https://commons.wikimedia.org/wiki/File:Thomas_Edison2.jpg",
    "sha1": "72d5511fff393874d6966e3acb84654c5071db06"
  },
  {
    "id": "davinci",
    "title": "Leonardo da Vinci",
    "subtitle": "Polymath & Inventor",
    "category": "inventor",
    "year": "c.1512",
    "license": "Public domain",
    "commonsFile": "Francesco_Melzi_-_Portrait_of_Leonardo.png",
    "commonsUrl": "https://commons.wikimedia.org/wiki/File:Francesco_Melzi_-_Portrait_of_Leonardo.png",
    "sha1": "a2b5db459e7ddfb4655cc731796d657a935fcba2"
  },
  {
    "id": "bell",
    "title": "Alexander Graham Bell",
    "subtitle": "Inventor",
    "category": "inventor",
    "year": "c.1914",
    "license": "Public domain",
    "commonsFile": "Alexander_Graham_Bell.jpg",
    "commonsUrl": "https://commons.wikimedia.org/wiki/File:Alexander_Graham_Bell.jpg",
    "sha1": "cec8fbc343562c46c15a5f422095acf115b540b0"
  },
  {
    "id": "wright",
    "title": "Wright Brothers",
    "subtitle": "Aviation Pioneers",
    "category": "inventor",
    "year": "1903",
    "license": "Public domain",
    "commonsFile": "Wrightflyer.jpg",
    "commonsUrl": "https://commons.wikimedia.org/wiki/File:Wrightflyer.jpg",
    "sha1": "15e3d246d1c368fa47cec306e3a50f990f2dcf62"
  },
  {
    "id": "hopper",
    "title": "Grace Hopper",
    "subtitle": "Computer Scientist",
    "category": "inventor",
    "year": "1984",
    "license": "Public domain",
    "commonsFile": "Commodore_Grace_M._Hopper,_USN_(covered).jpg",
    "commonsUrl": "https://commons.wikimedia.org/wiki/File:Commodore_Grace_M._Hopper%2C_USN_%28covered%29.jpg",
    "sha1": "e6ee984a37084b1bfbc8e55df22df439ca264850"
  },
  {
    "id": "marconi",
    "title": "Guglielmo Marconi",
    "subtitle": "Radio Pioneer",
    "category": "inventor",
    "year": "c.1908",
    "license": "Public domain",
    "commonsFile": "Guglielmo_Marconi.jpg",
    "commonsUrl": "https://commons.wikimedia.org/wiki/File:Guglielmo_Marconi.jpg",
    "sha1": "d464360761ac48b7e518258c3a021b60dbc827f9"
  },
  {
    "id": "gutenberg",
    "title": "Johannes Gutenberg",
    "subtitle": "Printer & Inventor",
    "category": "inventor",
    "year": "c.1584",
    "license": "Public domain",
    "commonsFile": "Gutenberg.jpg",
    "commonsUrl": "https://commons.wikimedia.org/wiki/File:Gutenberg.jpg",
    "sha1": "5e83ada73fb1bc9cddb864b0b7080d27447493ff"
  },
  {
    "id": "descartes",
    "title": "René Descartes",
    "subtitle": "Philosopher & Mathematician",
    "category": "scientist",
    "year": "1649",
    "license": "Public domain",
    "commonsFile": "Frans_Hals_-_Portret_van_René_Descartes.jpg",
    "commonsUrl": "https://commons.wikimedia.org/wiki/File:Frans_Hals_-_Portret_van_Ren%C3%A9_Descartes.jpg",
    "sha1": "0b9bbd76c5114c4cc0c65a73686f9b32b9903126"
  }
];

export const COLLECTIBLE_MAP: Record<string, CollectibleCard> = Object.fromEntries(
  COLLECTIBLES.map((c) => [c.id, c])
);

export const COLLECTIBLE_IDS: string[] = COLLECTIBLES.map((c) => c.id);
