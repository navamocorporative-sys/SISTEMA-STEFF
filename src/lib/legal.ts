// Términos y condiciones y aviso de privacidad del Sistema STEFF.
// Si cambias el contenido de forma importante, cambia LEGAL_VERSION para que
// todos los usuarios vuelvan a aceptarlos.

/** Marca que el usuario aceptó en la pantalla de inicio de sesión (se registra al entrar). */
export const LEGAL_ACCEPT_FLAG = 'steff-legal-aceptado'

export const LEGAL_VERSION = '2026-12'

const ACCEPTED_KEY = 'steff-legal-usuarios'

function acceptedList(): string[] {
  try {
    const v = JSON.parse(localStorage.getItem(ACCEPTED_KEY) ?? '[]') as unknown
    return Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : []
  } catch {
    return []
  }
}

/** Guarda en este dispositivo que el usuario ya aceptó (para no volver a pedirlo al entrar). */
export function rememberAccepted(username: string | null | undefined): void {
  if (!username) return
  const key = `${username.trim().toLowerCase()}|${LEGAL_VERSION}`
  const list = acceptedList()
  if (list.includes(key)) return
  try {
    localStorage.setItem(ACCEPTED_KEY, JSON.stringify([...list, key].slice(-20)))
  } catch {
    /* almacenamiento no disponible */
  }
}

export function hasAccepted(username: string): boolean {
  return acceptedList().includes(`${username.trim().toLowerCase()}|${LEGAL_VERSION}`)
}
export const LEGAL_UPDATED = '9 de diciembre de 2026'

export interface LegalSection {
  title: string
  paragraphs: string[]
}

const RESPONSABLE = 'STEFF, con domicilio en Hermosillo, Sonora, México (en adelante, "STEFF", "el Responsable" o "nosotros")'
const CONTACTO = 'por WhatsApp al número +52 662 307 2270'

export const PRIVACY: LegalSection[] = [
  {
    title: 'I. Identidad y domicilio del Responsable',
    paragraphs: [
      `${RESPONSABLE} es el responsable del tratamiento de los datos personales que se recaban a través del Sistema STEFF para Eventos (en adelante, "la Plataforma"), en términos de la Ley Federal de Protección de Datos Personales en Posesión de los Particulares publicada en el Diario Oficial de la Federación el 20 de marzo de 2025 (en adelante, "la Ley"), y demás disposiciones aplicables.`,
      `El presente Aviso de Privacidad Integral tiene por objeto informar a los titulares de los datos personales, de manera clara, previa y suficiente, sobre la existencia y características principales del tratamiento al que serán sometidos sus datos, a fin de que puedan tomar decisiones informadas al respecto, conforme a los principios de licitud, finalidad, lealtad, consentimiento, calidad, proporcionalidad, información y responsabilidad que establece la Ley.`,
    ],
  },
  {
    title: 'II. Datos personales que se recaban',
    paragraphs: [
      'Para la prestación del servicio, la Plataforma puede recabar y tratar las siguientes categorías de datos personales: (a) datos de identificación y contacto del suscriptor y de los usuarios que éste autorice, tales como nombre, nombre de usuario, teléfono, correo electrónico, ciudad y nombre comercial; (b) datos de uso de la Plataforma, tales como módulos consultados, acciones realizadas, fecha y hora de acceso, y tipo de navegador o dispositivo; (c) la información que el suscriptor captura voluntariamente para la operación de su negocio, incluyendo datos de sus clientes, de su personal, de sus eventos, contratos, pagos, proveedores, ubicaciones de eventos e imágenes; y (d) las opiniones, comentarios y sugerencias que el usuario decida compartir.',
      'La Plataforma no solicita datos personales sensibles en los términos de la Ley. En caso de que el suscriptor decida capturar información de esa naturaleza respecto de terceros, lo hará bajo su exclusiva responsabilidad y deberá contar con el consentimiento expreso que la Ley exige.',
      'Respecto de los datos de terceros (clientes, familiares, personal o proveedores) que el suscriptor capture en la Plataforma, el suscriptor reconoce que actúa como responsable de dichos datos frente a sus titulares, y que STEFF únicamente los trata por cuenta del suscriptor como encargado, con el solo propósito de almacenarlos y permitir su consulta y uso dentro de la cuenta del propio suscriptor.',
    ],
  },
  {
    title: 'III. Finalidades del tratamiento',
    paragraphs: [
      'Finalidades primarias, necesarias para la relación jurídica con el titular: (i) crear, administrar y proteger la cuenta del suscriptor y de sus usuarios; (ii) permitir el uso de las funciones de la Plataforma, como el registro de eventos, la generación de contratos y guías de trabajo, el control de entregas, finanzas y clientes; (iii) verificar la vigencia de la suscripción y el tipo de plan contratado; (iv) brindar soporte y atender solicitudes; y (v) cumplir obligaciones legales aplicables.',
      'Finalidades secundarias, que no son necesarias para el servicio pero nos permiten mejorarlo: (i) elaborar estadísticas internas y análisis de uso de la Plataforma, de forma agregada, para identificar los módulos más utilizados, corregir fallas y desarrollar mejoras; (ii) conocer la opinión de los usuarios mediante encuestas o formularios de sugerencias; y (iii) contactar al suscriptor para informarle sobre la vigencia de su plan, cambios en el servicio o nuevas funciones.',
      'El titular puede manifestar su negativa al tratamiento de sus datos para las finalidades secundarias en cualquier momento, mediante solicitud enviada a través de los medios de contacto señalados en este Aviso. La negativa no será motivo para negar el servicio.',
    ],
  },
  {
    title: 'IV. Separación de la información y confidencialidad',
    paragraphs: [
      'La información de cada suscriptor se almacena de forma lógicamente separada. Un suscriptor y su equipo únicamente pueden consultar la información de su propia cuenta; en ningún caso los datos de un suscriptor se muestran a otros suscriptores, ni a sus equipos de trabajo, ni a terceros ajenos a la operación de la Plataforma.',
      'El administrador de la Plataforma puede consultar la información de las cuentas exclusivamente para fines de soporte, seguridad, administración de suscripciones, estadísticas de uso y mejora del servicio, y se obliga a guardar confidencialidad sobre ella, aun después de concluida la relación con el suscriptor.',
    ],
  },
  {
    title: 'V. Transferencias y remisiones de datos',
    paragraphs: [
      'STEFF no vende, renta ni comercializa los datos personales. Los datos no se transfieren a terceros, salvo en los casos previstos por la Ley que no requieren consentimiento, como el cumplimiento de una orden de autoridad competente.',
      'Para operar, la Plataforma utiliza proveedores de servicios tecnológicos (alojamiento de la aplicación, base de datos y almacenamiento de archivos) que pueden ubicarse fuera de México. Dichos proveedores actúan como encargados, tratan los datos únicamente conforme a las instrucciones del Responsable y se encuentran obligados contractualmente a protegerlos. Estas comunicaciones constituyen remisiones y no requieren el consentimiento del titular conforme a la Ley.',
    ],
  },
  {
    title: 'VI. Medidas de seguridad',
    paragraphs: [
      'El Responsable ha implementado medidas de seguridad administrativas, técnicas y físicas para proteger los datos personales contra daño, pérdida, alteración, destrucción o uso, acceso o tratamiento no autorizado, entre ellas: acceso mediante usuario y contraseña, contraseñas cifradas, conexiones cifradas, reglas de acceso por cuenta en la base de datos, documentos privados con enlaces temporales y permisos diferenciados entre administradores y colaboradores.',
      'Ningún sistema es completamente infalible. En caso de una vulneración de seguridad que afecte de forma significativa los derechos patrimoniales o morales de los titulares, el Responsable lo informará sin dilación para que puedan tomar las medidas correspondientes.',
    ],
  },
  {
    title: 'VII. Derechos ARCO y revocación del consentimiento',
    paragraphs: [
      'El titular tiene derecho a conocer qué datos personales tenemos de él, para qué los utilizamos y las condiciones del uso que les damos (Acceso); a solicitar la corrección de su información cuando esté desactualizada, sea inexacta o incompleta (Rectificación); a que la eliminemos de nuestros registros o bases de datos cuando considere que no está siendo utilizada adecuadamente (Cancelación); y a oponerse al uso de sus datos para fines específicos (Oposición). Estos derechos se conocen como derechos ARCO.',
      `Para ejercer cualquiera de los derechos ARCO, o para revocar el consentimiento otorgado, el titular deberá enviar una solicitud ${CONTACTO}, indicando su nombre, el medio para comunicarle la respuesta, los documentos que acrediten su identidad o, en su caso, la representación legal, la descripción clara de los datos y del derecho que desea ejercer, y cualquier elemento que facilite la localización de los datos. El Responsable comunicará la determinación adoptada en un plazo máximo de veinte días hábiles contados desde la recepción de la solicitud y, de resultar procedente, la hará efectiva dentro de los quince días hábiles siguientes. El ejercicio de estos derechos es gratuito.`,
      'Si el titular considera que su derecho a la protección de datos personales ha sido vulnerado, podrá acudir ante la autoridad competente en materia de protección de datos personales en posesión de los particulares, que conforme a la Ley es la Secretaría Anticorrupción y Buen Gobierno.',
    ],
  },
  {
    title: 'VIII. Conservación de los datos',
    paragraphs: [
      'Los datos se conservarán durante el tiempo que la cuenta del suscriptor permanezca vigente y, posteriormente, durante el plazo necesario para atender responsabilidades derivadas del tratamiento o exigidas por la ley. Concluido dicho plazo, los datos serán bloqueados y, posteriormente, suprimidos de forma segura. El suscriptor puede solicitar la exportación o eliminación de la información de su cuenta en cualquier momento.',
    ],
  },
  {
    title: 'IX. Uso de tecnologías de rastreo',
    paragraphs: [
      'La Plataforma utiliza almacenamiento local del navegador únicamente para mantener la sesión iniciada y recordar preferencias de uso. Asimismo, registra de manera interna los módulos consultados y algunas acciones realizadas, con la finalidad estadística descrita en este Aviso. No se utilizan estas tecnologías para mostrar publicidad de terceros.',
    ],
  },
  {
    title: 'X. Cambios al Aviso de Privacidad',
    paragraphs: [
      'El presente Aviso puede sufrir modificaciones derivadas de nuevos requerimientos legales, de nuestras propias necesidades o de cambios en el servicio. Cualquier modificación se dará a conocer dentro de la propia Plataforma y, cuando el cambio sea relevante, se solicitará nuevamente la aceptación del usuario.',
    ],
  },
]

export const TERMS: LegalSection[] = [
  {
    title: '1. Objeto y aceptación',
    paragraphs: [
      `Los presentes Términos y Condiciones de Uso (en adelante, "los Términos") regulan el acceso y uso del Sistema STEFF para Eventos (en adelante, "la Plataforma"), propiedad de ${RESPONSABLE}. Al marcar la casilla de aceptación y utilizar la Plataforma, el usuario manifiesta haber leído, entendido y aceptado íntegramente estos Términos y el Aviso de Privacidad. Si no está de acuerdo, deberá abstenerse de utilizar la Plataforma.`,
      'La aceptación queda registrada electrónicamente con la fecha, hora, usuario y versión del documento aceptado, lo cual tiene plena validez en términos de la legislación mexicana aplicable a los medios electrónicos.',
    ],
  },
  {
    title: '2. Definiciones',
    paragraphs: [
      'Para efectos de estos Términos se entenderá por: (a) "Suscriptor": la persona física o moral que contrata el acceso a la Plataforma para administrar su negocio; (b) "Usuario": toda persona que accede a la Plataforma con un nombre de usuario y contraseña, ya sea el Suscriptor o alguno de los miembros de su equipo autorizados por él; (c) "Cuenta": el espacio independiente asignado a cada Suscriptor, en el que se almacena su información; (d) "Plan": la modalidad de suscripción contratada, con la vigencia y beneficios que se informen en la Plataforma; y (e) "Administrador de la Plataforma": STEFF, en su carácter de titular y operador del servicio.',
    ],
  },
  {
    title: '3. Cuentas, usuarios y contraseñas',
    paragraphs: [
      'Las cuentas de los Suscriptores son creadas por el Administrador de la Plataforma. El Suscriptor podrá crear usuarios para los miembros de su equipo, asignándoles el rol de administrador o colaborador, y será responsable de la actuación de dichos usuarios dentro de su Cuenta.',
      'Cada Usuario es responsable de mantener la confidencialidad de su contraseña y de toda actividad realizada con su usuario. El Usuario se obliga a notificar de inmediato cualquier uso no autorizado. STEFF no será responsable por los daños derivados del uso indebido de contraseñas por causas imputables al Usuario o al Suscriptor.',
    ],
  },
  {
    title: '4. Suscripción, vigencia y suspensión',
    paragraphs: [
      'El acceso a la Plataforma está sujeto a una suscripción por un periodo determinado en días, conforme al Plan asignado. STEFF podrá otorgar periodos de prueba sin costo, cuya duración se informará al Suscriptor.',
      'Al concluir la vigencia de la suscripción, o cuando ésta sea suspendida por el Administrador de la Plataforma, el acceso de todos los usuarios de la Cuenta quedará restringido hasta su renovación o reactivación. La información de la Cuenta se conservará conforme a lo previsto en el Aviso de Privacidad.',
      'STEFF podrá modificar los Planes, sus precios, duración y beneficios. Los cambios no afectarán la vigencia que el Suscriptor tenga contratada al momento del cambio.',
    ],
  },
  {
    title: '5. Uso permitido y obligaciones del usuario',
    paragraphs: [
      'El Usuario se obliga a utilizar la Plataforma de conformidad con la ley, la moral, el orden público y estos Términos. Queda prohibido: (a) intentar acceder a información de otras Cuentas; (b) vulnerar, probar o eludir las medidas de seguridad; (c) utilizar la Plataforma para fines ilícitos, fraudulentos o para enviar comunicaciones no solicitadas de forma masiva; (d) capturar información falsa o de terceros sin contar con su autorización; y (e) copiar, revender o explotar comercialmente la Plataforma sin autorización por escrito de STEFF.',
      'El Suscriptor garantiza que cuenta con el consentimiento de sus clientes, personal, proveedores y demás terceros para capturar y tratar sus datos personales en la Plataforma, incluyendo fotografías de familiares y ubicaciones de eventos, y se obliga a sacar en paz y a salvo a STEFF de cualquier reclamación derivada del incumplimiento de esta obligación.',
    ],
  },
  {
    title: '6. Información del suscriptor',
    paragraphs: [
      'La información que el Suscriptor captura en la Plataforma le pertenece. STEFF no la utilizará para fines distintos a la prestación y mejora del servicio, ni la mostrará a otros suscriptores o a terceros, salvo por requerimiento de autoridad competente.',
      'El Suscriptor autoriza a STEFF a analizar de manera interna el uso de la Plataforma (módulos consultados, acciones realizadas y su frecuencia) y la información agregada de su Cuenta, con el único propósito de mejorar la Plataforma, brindar soporte y elaborar estadísticas. Los resultados de dicho análisis no identificarán al Suscriptor frente a terceros.',
      'Es responsabilidad del Suscriptor verificar la exactitud de la información que captura y de los documentos que genera con la Plataforma, como contratos y guías de trabajo, antes de compartirlos con sus clientes o equipo.',
    ],
  },
  {
    title: '7. Servicios adicionales de STEFF',
    paragraphs: [
      'La Plataforma puede incluir botones para solicitar a STEFF servicios de equipo de trabajo, edición o respaldo de material. Dichos botones únicamente facilitan el contacto por WhatsApp; cualquier servicio que se contrate se regirá por el acuerdo que las partes celebren por separado, incluyendo su precio, alcance y condiciones.',
    ],
  },
  {
    title: '8. Disponibilidad del servicio',
    paragraphs: [
      'STEFF procurará que la Plataforma se encuentre disponible de forma continua; sin embargo, no garantiza que el servicio esté libre de interrupciones o errores, los cuales pueden deberse a mantenimiento, actualizaciones, fallas de proveedores tecnológicos, de conexión a internet o causas de fuerza mayor. STEFF realizará esfuerzos razonables para restablecer el servicio a la brevedad.',
      'Se recomienda al Suscriptor descargar periódicamente los documentos importantes que genere en la Plataforma.',
    ],
  },
  {
    title: '9. Propiedad intelectual',
    paragraphs: [
      'La Plataforma, su código, diseño, logotipos, marcas, textos y demás elementos son propiedad de STEFF o se utilizan con autorización, y están protegidos por la legislación en materia de propiedad intelectual. El uso de la Plataforma no concede al Usuario ninguna licencia o derecho sobre dichos elementos, salvo el derecho limitado de uso durante la vigencia de la suscripción.',
    ],
  },
  {
    title: '10. Limitación de responsabilidad',
    paragraphs: [
      'En la medida permitida por la ley, STEFF no será responsable por daños indirectos, lucro cesante o pérdida de oportunidades derivados del uso o la imposibilidad de uso de la Plataforma, ni por las decisiones que el Suscriptor tome con base en la información que él mismo captura. La responsabilidad total de STEFF frente al Suscriptor no excederá del monto efectivamente pagado por éste durante los tres meses anteriores al hecho que dé origen a la reclamación.',
    ],
  },
  {
    title: '11. Opiniones y sugerencias',
    paragraphs: [
      'Las opiniones, comentarios y sugerencias que los Usuarios compartan a través de la Plataforma podrán ser utilizados libremente por STEFF para mejorar el servicio, sin que ello genere obligación de pago o compensación alguna a favor del Usuario.',
    ],
  },
  {
    title: '12. Modificaciones a los Términos',
    paragraphs: [
      'STEFF podrá modificar estos Términos en cualquier momento. Cuando las modificaciones sean relevantes, se solicitará nuevamente la aceptación del Usuario al ingresar a la Plataforma. El uso continuado de la Plataforma después de aceptar la nueva versión implica la conformidad con la misma.',
    ],
  },
  {
    title: '13. Terminación',
    paragraphs: [
      'STEFF podrá suspender o cancelar el acceso de cualquier Usuario o Cuenta que incumpla estos Términos, sin perjuicio de las acciones legales que correspondan. El Suscriptor podrá dar por terminada su suscripción en cualquier momento, solicitándolo por los medios de contacto establecidos.',
    ],
  },
  {
    title: '14. Legislación aplicable y jurisdicción',
    paragraphs: [
      'Estos Términos se rigen por las leyes de los Estados Unidos Mexicanos. Para la interpretación y cumplimiento de los mismos, las partes se someten a la jurisdicción de los tribunales competentes de la ciudad de Hermosillo, Sonora, renunciando a cualquier otro fuero que pudiera corresponderles por razón de sus domicilios presentes o futuros.',
      `Para cualquier duda o aclaración relacionada con estos Términos, el Usuario puede comunicarse ${CONTACTO}.`,
    ],
  },
]
