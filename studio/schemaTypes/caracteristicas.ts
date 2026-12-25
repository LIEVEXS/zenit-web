// Las primeras, en el mismo orden que los Sí/No del panel antiguo (garaje, terraza, amueblado, animales, vistas, piscina, playa, vacacional).
// «menosEn»: tipos de inmueble a los que no se les ofrece.
// «tipos»: salen debajo al marcarla y se guardan en la misma lista como «calefaccion:gas». Sus textos en la web, en ui-extra.json.
export const CARACTERISTICAS: {value: string; title: string; tipos?: {value: string; title: string}[]; menosEn?: string[]}[] = [
  {value: 'garaje', title: 'Garaje'},
  {
    value: 'terraza',
    title: 'Terraza',
    tipos: [
      {value: 'descubierta', title: 'Descubierta'},
      {value: 'cubierta', title: 'Cubierta'},
      {value: 'acristalada', title: 'Acristalada'},
      {value: 'azotea', title: 'Azotea o solárium'},
    ],
  },
  {value: 'balcon', title: 'Balcón'},
  {value: 'amueblado', title: 'Amueblado'},
  {value: 'admiteAnimales', title: 'Admite animales'},
  {value: 'vistas', title: 'Vistas'},
  {value: 'piscina', title: 'Piscina'},
  {value: 'primeraLinea', title: 'Primera línea de playa'},
  {value: 'licenciaTuristica', title: 'Licencia turística / alquiler vacacional'},
  {value: 'trastero', title: 'Trastero'},
  {value: 'jardin', title: 'Jardín'},
  {value: 'ascensor', title: 'Ascensor'},
  {value: 'luminoso', title: 'Luminoso'},
  {value: 'exterior', title: 'Exterior'},
  {
    value: 'calefaccion',
    title: 'Calefacción',
    tipos: [
      {value: 'gas', title: 'Gas natural'},
      {value: 'propano', title: 'Propano o butano'},
      {value: 'gasoleo', title: 'Gasóleo'},
      {value: 'electrica', title: 'Eléctrica'},
      {value: 'aerotermia', title: 'Aerotermia o bomba de calor'},
      {value: 'sueloRadiante', title: 'Suelo radiante'},
      {value: 'biomasa', title: 'Leña o pellets'},
      {value: 'central', title: 'Central (del edificio)'},
    ],
  },
  {value: 'placasSolares', title: 'Placas solares'},
  {value: 'aireAcondicionado', title: 'Aire acondicionado'},
  {value: 'chimenea', title: 'Chimenea'},
  {value: 'almacen', title: 'Almacén'},
  {value: 'acondicionado', title: 'Acondicionado'},
  {value: 'accesible', title: 'Vivienda adaptada para personas con movilidad reducida'},
  {value: 'salidaHumos', title: 'Salida de humos', menosEn: ['piso']},
]
