import Link from "next/link";
import { LegalShell, H2, P, UL, Note } from "@/components/legal/LegalBlocks";
import { EFFECTIVE_DATE, LAST_UPDATED, LEGAL_COMPANY_NAME, BUSINESS_ADDRESS, COMPANY_COUNTRY, GENERAL_CONTACT_EMAIL, GOVERNING_JURISDICTION, DISPUTE_FORUM, LIABILITY_MONTHS } from "@/lib/legal";

// Spanish (courtesy) version of the Terms of Service. Same sections and ids as the English page (src/app/terms/page.tsx).
// Pending review by the client's legal counsel; the English version prevails.
const SECTIONS = [
  { id: "about-plungers", label: "1. Acerca de Plungers" },
  { id: "eligibility", label: "2. Elegibilidad" },
  { id: "accounts", label: "3. Cuentas" },
  { id: "traveler-accounts", label: "4. Cuentas de viajero" },
  { id: "business-accounts", label: "5. Cuentas de negocios y proveedores" },
  { id: "experience-listings", label: "6. Publicaciones de experiencias" },
  { id: "provider-responsibilities", label: "7. Responsabilidades de los proveedores" },
  { id: "verification", label: "8. Verificación de identidad y de negocios" },
  { id: "payments", label: "9. Pagos" },
  { id: "refunds", label: "10. Reembolsos y cancelaciones" },
  { id: "bookings", label: "11. Reservas" },
  { id: "reviews", label: "12. Reseñas y calificaciones" },
  { id: "user-content", label: "13. Contenido generado por los usuarios" },
  { id: "intellectual-property", label: "14. Propiedad intelectual" },
  { id: "acceptable-use", label: "15. Uso aceptable" },
  { id: "third-party-services", label: "16. Servicios de terceros" },
  { id: "maps", label: "17. Mapas e información de ubicación" },
  { id: "safety", label: "18. Seguridad" },
  { id: "disclaimers", label: "19. Exclusión de garantías" },
  { id: "limitation-of-liability", label: "20. Limitación de responsabilidad" },
  { id: "indemnification", label: "21. Indemnización" },
  { id: "suspension", label: "22. Suspensión y terminación" },
  { id: "platform-changes", label: "23. Cambios en la Plataforma" },
  { id: "terms-changes", label: "24. Cambios en estos Términos" },
  { id: "governing-law", label: "25. Ley aplicable y controversias" },
  { id: "severability", label: "26. Divisibilidad" },
  { id: "entire-agreement", label: "27. Acuerdo completo" },
  { id: "contact", label: "28. Contáctenos" },
];

export default function TermsEs() {
  return (
    <LegalShell
      eyebrow="Legal"
      title="Términos de servicio"
      dates={`Fecha de entrada en vigor: ${EFFECTIVE_DATE} • Última actualización: ${LAST_UPDATED}`}
      tocTitle="En esta página"
      sections={SECTIONS}
      courtesy="Traducción de cortesía, sujeta a revisión legal. Si existe alguna diferencia entre esta versión y la versión en inglés, prevalece la versión en inglés."
    >
      <P>Le damos la bienvenida a Plungers.</P>
      <P>
        Estos Términos de servicio (los “Términos”) regulan su acceso y uso del sitio web, la plataforma, las aplicaciones y los servicios
        relacionados de Plungers (en conjunto, la “Plataforma”).
      </P>
      <P>
        Al crear una cuenta, acceder a la Plataforma, enviar una solicitud, publicar una experiencia, realizar una reserva o utilizar
        Plungers de cualquier otra forma, usted acepta estos Términos.
      </P>
      <P>Si no está de acuerdo con estos Términos, no debe utilizar la Plataforma.</P>

      <H2 id="about-plungers">1. Acerca de Plungers</H2>
      <P>
        Plungers es una plataforma de mercado diseñada para conectar a los viajeros con experiencias locales ofrecidas por negocios
        independientes y proveedores de experiencias.
      </P>
      <P>
        Plungers puede ofrecer tecnología que permite a los usuarios descubrir, reseñar, comunicarse y reservar experiencias.
      </P>
      <P>
        Salvo que se indique expresamente lo contrario, Plungers no es el proveedor, operador, propietario ni proveedor directo de las
        experiencias publicadas por negocios independientes.
      </P>
      <P>
        El negocio o proveedor de experiencias correspondiente es responsable de ofrecer su experiencia tal como se describe en la Plataforma.
      </P>

      <H2 id="eligibility">2. Elegibilidad</H2>
      <P>Para utilizar Plungers, usted debe tener capacidad legal para celebrar un acuerdo vinculante conforme a la legislación aplicable.</P>
      <P>Al utilizar la Plataforma, usted declara que:</P>
      <UL>
        <li>La información que proporciona es veraz y actual.</li>
        <li>Tiene autoridad para aceptar estos Términos.</li>
        <li>Cumplirá las leyes y los reglamentos aplicables.</li>
        <li>No utilizará la Plataforma con fines fraudulentos, ilícitos o abusivos.</li>
      </UL>
      <P>Pueden aplicarse requisitos de edad adicionales a experiencias específicas.</P>

      <H2 id="accounts">3. Cuentas</H2>
      <P>Algunas funciones de la Plataforma requieren que usted cree una cuenta.</P>
      <P>Puede registrarse mediante los métodos de autenticación compatibles, que pueden incluir:</P>
      <UL>
        <li>Autenticación por correo electrónico</li>
        <li>Google</li>
        <li>Facebook</li>
        <li>Microsoft</li>
        <li>Otros proveedores de autenticación que Plungers incorpore</li>
      </UL>
      <P>Usted es responsable de:</P>
      <UL>
        <li>Proporcionar información veraz</li>
        <li>Mantener la seguridad de su cuenta</li>
        <li>Mantener actualizada la información de su cuenta</li>
        <li>Proteger sus credenciales de acceso</li>
        <li>Toda la actividad que ocurra a través de su cuenta, salvo que se deba a circunstancias fuera de su control razonable</li>
      </UL>
      <P>Debe notificar a Plungers de inmediato si cree que se ha accedido a su cuenta sin autorización.</P>
      <P>Plungers puede suspender o cancelar las cuentas que infrinjan estos Términos o la legislación aplicable.</P>

      <H2 id="traveler-accounts">4. Cuentas de viajero</H2>
      <P>Los viajeros pueden utilizar Plungers para:</P>
      <UL>
        <li>Explorar experiencias</li>
        <li>Buscar experiencias</li>
        <li>Guardar experiencias</li>
        <li>Ver los detalles de las experiencias</li>
        <li>Enviar consultas</li>
        <li>Realizar reservas cuando estén disponibles</li>
        <li>Enviar reseñas y calificaciones</li>
        <li>Administrar la información de su cuenta</li>
      </UL>
      <P>
        Los viajeros son responsables de revisar los detalles, requisitos, restricciones, instrucciones de encuentro, políticas de
        cancelación y demás información relacionada con una experiencia antes de reservar.
      </P>

      <H2 id="business-accounts">5. Cuentas de negocios y de proveedores de experiencias</H2>
      <P>Los negocios pueden solicitar convertirse en proveedores de experiencias en Plungers.</P>
      <P>Es posible que se solicite a los negocios proporcionar información que incluya:</P>
      <UL>
        <li>Datos del negocio</li>
        <li>Información de contacto</li>
        <li>Información de la experiencia</li>
        <li>Precios</li>
        <li>Ubicación</li>
        <li>Disponibilidad</li>
        <li>Documentación de respaldo</li>
        <li>Información de verificación de identidad o del negocio</li>
      </UL>
      <P>Enviar una solicitud no garantiza su aceptación.</P>
      <P>
        Plungers puede revisar, aprobar, rechazar, suspender o eliminar cuentas de negocios o experiencias a su discreción, sujeto a la
        legislación aplicable y a las obligaciones contractuales.
      </P>
      <P>Los negocios son responsables de que toda la información enviada a Plungers sea veraz, lícita y actual.</P>

      <H2 id="experience-listings">6. Publicaciones de experiencias</H2>
      <P>Los negocios son responsables de la exactitud de sus publicaciones de experiencias.</P>
      <P>Las publicaciones pueden incluir:</P>
      <UL>
        <li>Descripciones de la experiencia</li>
        <li>Fotografías y otros medios</li>
        <li>Precios</li>
        <li>Disponibilidad</li>
        <li>Duración</li>
        <li>Ubicación</li>
        <li>Requisitos</li>
        <li>Restricciones</li>
        <li>Políticas de cancelación</li>
        <li>Servicios incluidos o excluidos</li>
        <li>Requisitos para los participantes</li>
      </UL>
      <P>
        Los negocios no deben publicar experiencias engañosas, fraudulentas, ilícitas, discriminatorias, inseguras ni prohibidas de
        cualquier otra forma.
      </P>
      <P>
        Plungers puede modificar, rechazar, suspender o eliminar las publicaciones que infrinjan estos Términos o los estándares de la Plataforma.
      </P>

      <H2 id="provider-responsibilities">7. Responsabilidades de los proveedores de experiencias</H2>
      <P>Los negocios y proveedores de experiencias son responsables de:</P>
      <UL>
        <li>Ofrecer la experiencia en lo sustancial tal como se describe</li>
        <li>Mantener las licencias, permisos, seguros o aprobaciones que exija la legislación aplicable</li>
        <li>Indicar con exactitud la disponibilidad y los precios</li>
        <li>Cumplir los requisitos de seguridad aplicables</li>
        <li>Tratar a los viajeros de forma lícita y respetuosa</li>
        <li>Cumplir los requisitos aplicables de accesibilidad y no discriminación</li>
        <li>Comunicar a los viajeros los cambios importantes</li>
        <li>Cumplir las reservas confirmadas, salvo circunstancias legítimas de cancelación o de fuerza mayor</li>
      </UL>
      <P>
        Plungers no garantiza de manera independiente que todos los negocios o experiencias cumplan todos los requisitos legales locales.
      </P>

      <H2 id="verification">8. Verificación de identidad y de negocios</H2>
      <P>Plungers puede exigir a los usuarios o negocios que completen procedimientos de verificación de identidad u otros procedimientos de verificación.</P>
      <P>La verificación puede realizarse a través de servicios de terceros, como Stripe Identity u otros proveedores de verificación.</P>
      <P>Está estrictamente prohibido proporcionar información de identificación falsa, engañosa, fraudulenta o robada.</P>
      <P>
        No completar un proceso de verificación requerido puede dar lugar a que una cuenta o experiencia sea restringida, suspendida o rechazada.
      </P>
      <P>
        Completar la verificación de identidad no constituye un respaldo ni una garantía del carácter, las cualificaciones, la seguridad
        o la conducta de un usuario.
      </P>

      <H2 id="payments">9. Pagos</H2>
      <P>Los pagos por experiencias pueden procesarse a través de proveedores de pago externos, incluido Stripe.</P>
      <P>
        Cuando usted realiza un pago a través de Plungers, autoriza al proveedor de pagos correspondiente a procesar la transacción con
        el método de pago que proporcione.
      </P>
      <P>
        Los precios mostrados en la Plataforma pueden incluir o excluir los impuestos, tarifas o cargos aplicables, según se indique
        durante el proceso de reserva.
      </P>
      <P>
        Plungers puede facilitar los pagos entre viajeros y proveedores de experiencias, pero la estructura exacta de pagos y
        transferencias puede variar según la experiencia y los acuerdos aplicables.
      </P>

      <H2 id="refunds">10. Reembolsos y cancelaciones</H2>
      <P>Cada experiencia puede tener su propia política de cancelación y reembolso.</P>
      <P>La política aplicable debe revisarse antes de completar una reserva.</P>
      <P>
        Cuando Plungers procese un reembolso, este se devolverá, por lo general, mediante el método de pago original, sujeto al tiempo de
        procesamiento del proveedor de pagos correspondiente.
      </P>
      <P>
        Cuando un negocio cancele una experiencia, Plungers puede ofrecer un reembolso u otra solución conforme a los términos de reserva
        y cancelación aplicables.
      </P>
      <P>Plungers puede establecer procedimientos de reembolso adicionales a medida que se desarrolle la Plataforma.</P>

      <H2 id="bookings">11. Reservas</H2>
      <P>
        Una reserva solo podrá considerarse confirmada cuando la Plataforma envíe una confirmación o indique de otra manera que la
        transacción se completó con éxito.
      </P>
      <P>Los viajeros son responsables de proporcionar información de reserva veraz.</P>
      <P>
        Los negocios son responsables de cumplir las reservas confirmadas, salvo cuando los términos aplicables permitan la cancelación.
      </P>
      <P>
        Plungers puede cancelar o restringir una reserva cuando sea necesario para prevenir fraudes, por motivos de seguridad, problemas
        técnicos, cumplimiento legal u otras razones legítimas.
      </P>

      <H2 id="reviews">12. Reseñas y calificaciones</H2>
      <P>Plungers puede permitir que los viajeros envíen reseñas y calificaciones de las experiencias.</P>
      <P>Las reseñas deben reflejar la experiencia genuina de quien las escribe.</P>
      <P>Los usuarios no deben:</P>
      <UL>
        <li>Enviar reseñas fraudulentas</li>
        <li>Reseñar experiencias en las que no participaron</li>
        <li>Manipular las calificaciones</li>
        <li>Aceptar una compensación a cambio de reseñas engañosas</li>
        <li>Amenazar u hostigar a negocios u otros usuarios mediante reseñas</li>
        <li>Publicar contenido ilícito, difamatorio, discriminatorio o abusivo</li>
        <li>Incluir información personal o confidencial innecesaria</li>
      </UL>
      <P>Plungers puede moderar, eliminar o restringir las reseñas que infrinjan estos Términos.</P>
      <P>
        Plungers no garantiza que las reseñas sean exactas, completas o representativas de la experiencia de todos los usuarios.
      </P>

      <H2 id="user-content">13. Contenido generado por los usuarios</H2>
      <P>
        Los usuarios y los negocios pueden enviar fotografías, textos, reseñas, descripciones, logotipos, videos y otro contenido
        (“Contenido del usuario”).
      </P>
      <P>Usted conserva la propiedad del Contenido del usuario que le pertenezca legalmente.</P>
      <P>
        Al enviar Contenido del usuario a Plungers, usted otorga a Plungers una licencia mundial, no exclusiva, libre de regalías,
        transferible y sublicenciable para alojar, almacenar, reproducir, mostrar, distribuir, adaptar, dar formato y utilizar ese
        contenido en la medida razonablemente necesaria para operar, promover, mejorar y ofrecer la Plataforma.
      </P>
      <P>Usted declara que:</P>
      <UL>
        <li>Es propietario del contenido o cuenta con los derechos necesarios para enviarlo.</li>
        <li>Su contenido no infringe los derechos de otra persona.</li>
        <li>Su contenido no infringe la legislación aplicable.</li>
        <li>Su contenido no contiene material ilícito ni malicioso.</li>
      </UL>
      <P>Plungers puede eliminar el Contenido del usuario que infrinja estos Términos.</P>

      <H2 id="intellectual-property">14. Propiedad intelectual</H2>
      <P>
        La Plataforma, incluidos su software, diseño, marca, marcas registradas, gráficos, interfaces, textos, funcionalidad y contenido
        original, es propiedad de Plungers o está licenciada a Plungers, y está protegida por las leyes de propiedad intelectual aplicables.
      </P>
      <P>Salvo lo permitido expresamente por estos Términos, usted no puede:</P>
      <UL>
        <li>Copiar ni reproducir la Plataforma</li>
        <li>Aplicar ingeniería inversa ni intentar extraer el código fuente</li>
        <li>Extraer ni recopilar sistemáticamente datos de la Plataforma</li>
        <li>Reproducir la marca de Plungers sin autorización</li>
        <li>Crear obras derivadas del contenido de la Plataforma</li>
        <li>Utilizar sistemas automatizados para acceder a la Plataforma de una manera que infrinja estos Términos</li>
      </UL>
      <P>Los negocios conservan la propiedad del contenido que proporcionen de manera independiente, sujeto a la licencia descrita anteriormente.</P>

      <H2 id="acceptable-use">15. Uso aceptable</H2>
      <P>Usted se compromete a no utilizar Plungers para:</P>
      <UL>
        <li>Cometer fraude</li>
        <li>Hacerse pasar por otra persona o negocio</li>
        <li>Crear cuentas falsas</li>
        <li>Proporcionar información falsa de identidad o del negocio</li>
        <li>Eludir los sistemas de verificación</li>
        <li>Cargar software malicioso</li>
        <li>Intentar accesos no autorizados</li>
        <li>Interferir con la seguridad de la Plataforma</li>
        <li>Extraer o recopilar información sin autorización</li>
        <li>Promover actividades ilícitas</li>
        <li>Hostigar, amenazar o abusar de otros usuarios</li>
        <li>Discriminar ilícitamente a los usuarios</li>
        <li>Publicar experiencias engañosas o fraudulentas</li>
        <li>Manipular reseñas o calificaciones</li>
        <li>
          Realizar transacciones fuera de la Plataforma con el fin de evitar las tarifas o los controles aplicables de la Plataforma,
          cuando lo prohíban los acuerdos aplicables
        </li>
      </UL>

      <H2 id="third-party-services">16. Servicios de terceros</H2>
      <P>Plungers depende de servicios de terceros para ofrecer partes de la Plataforma.</P>
      <P>Estos pueden incluir servicios de:</P>
      <UL>
        <li>Pagos</li>
        <li>Verificación de identidad</li>
        <li>Autenticación</li>
        <li>Alojamiento de bases de datos</li>
        <li>Mapas</li>
        <li>Infraestructura</li>
        <li>Analítica</li>
        <li>Comunicaciones</li>
        <li>Seguridad</li>
      </UL>
      <P>Los servicios de terceros pueden tener sus propios términos y políticas.</P>
      <P>El uso que usted haga de esos servicios puede estar sujeto a los términos del tercero correspondiente.</P>

      <H2 id="maps">17. Mapas e información de ubicación</H2>
      <P>Plungers puede utilizar servicios de mapas y ubicación para mostrar la ubicación de las experiencias y los negocios.</P>
      <P>La información de los mapas se ofrece por conveniencia y puede no ser siempre completamente exacta ni actual.</P>
      <P>
        Los usuarios deben verificar de manera independiente la información importante sobre ubicación, transporte, accesibilidad,
        seguridad y punto de encuentro antes de participar en una experiencia.
      </P>

      <H2 id="safety">18. Seguridad</H2>
      <P>
        Plungers es una plataforma de mercado y no garantiza la seguridad, calidad, legalidad, idoneidad ni condición de todas las
        experiencias o negocios publicados en la Plataforma.
      </P>
      <P>Los viajeros son responsables de valorar si una experiencia es adecuada para sus circunstancias.</P>
      <P>
        Los negocios son responsables de cumplir los requisitos de seguridad aplicables y de informar con exactitud los riesgos o
        requisitos importantes asociados con sus experiencias.
      </P>
      <P>
        Si una experiencia implica actividad física, viajes, alimentos, animales, agua, vehículos, alcohol, entornos controlados u otras
        circunstancias potencialmente peligrosas, los usuarios deben revisar con atención la información de la experiencia y seguir
        todas las instrucciones de seguridad.
      </P>

      <H2 id="disclaimers">19. Exclusión de garantías</H2>
      <P>
        En la máxima medida permitida por la legislación aplicable, Plungers ofrece la Plataforma “tal cual” y “según disponibilidad”.
      </P>
      <P>No garantizamos que:</P>
      <UL>
        <li>La Plataforma esté siempre disponible</li>
        <li>La Plataforma esté libre de errores</li>
        <li>La información de las experiencias sea siempre exacta</li>
        <li>Todos los negocios o experiencias cumplan las expectativas del usuario</li>
        <li>Todas las experiencias estén disponibles en todo momento</li>
        <li>Los servicios de terceros funcionen sin interrupciones</li>
      </UL>
      <P>
        Plungers no garantiza la conducta, las cualificaciones, la legalidad, la seguridad ni el desempeño de los negocios
        independientes ni de los viajeros.
      </P>
      <P>Nada de lo dispuesto en estos Términos excluye ni limita los derechos o protecciones que legalmente no puedan excluirse ni limitarse.</P>

      <H2 id="limitation-of-liability">20. Limitación de responsabilidad</H2>
      <P>
        En la máxima medida permitida por la legislación aplicable, Plungers no será responsable de los daños indirectos, incidentales,
        especiales, consecuentes, ejemplares o punitivos que surjan de, o estén relacionados con:
      </P>
      <UL>
        <li>Su uso de la Plataforma</li>
        <li>Su imposibilidad de utilizar la Plataforma</li>
        <li>Una experiencia ofrecida por un negocio independiente</li>
        <li>La conducta de otro usuario</li>
        <li>Servicios de terceros</li>
        <li>La pérdida de datos</li>
        <li>Accesos no autorizados causados por circunstancias fuera del control razonable de Plungers</li>
      </UL>
      <P>
        En la medida permitida por la legislación aplicable, la responsabilidad total de Plungers derivada de una reclamación relacionada
        con la Plataforma se limitará al monto que usted haya pagado a Plungers por el servicio correspondiente durante el periodo de{" "}
        {LIABILITY_MONTHS} meses anterior al hecho que dé origen a la reclamación.
      </P>
      <P>Esta limitación no se aplica cuando la legislación aplicable lo prohíba.</P>

      <H2 id="indemnification">21. Indemnización</H2>
      <P>
        En la medida permitida por la legislación aplicable, usted se compromete a defender, indemnizar y mantener indemne a Plungers y
        a sus propietarios, directivos, empleados, contratistas y proveedores de servicios frente a reclamaciones, responsabilidades,
        daños, pérdidas y gastos derivados de:
      </P>
      <UL>
        <li>Su incumplimiento de estos Términos</li>
        <li>Su Contenido del usuario</li>
        <li>Su uso indebido de la Plataforma</li>
        <li>Su incumplimiento de la legislación aplicable</li>
        <li>Su infracción de los derechos de otra persona</li>
        <li>Su conducta en relación con una experiencia</li>
      </UL>

      <H2 id="suspension">22. Suspensión y terminación de cuentas</H2>
      <P>Plungers puede suspender o cancelar el acceso a una cuenta cuando sea razonablemente necesario debido a:</P>
      <UL>
        <li>El incumplimiento de estos Términos</li>
        <li>Fraude o sospecha de fraude</li>
        <li>Problemas de seguridad</li>
        <li>Abuso u hostigamiento</li>
        <li>Información falsa</li>
        <li>Verificación fallida</li>
        <li>Actividad ilegal</li>
        <li>Problemas relacionados con pagos</li>
        <li>Conductas que puedan perjudicar a los usuarios o a la Plataforma</li>
      </UL>
      <P>Los usuarios pueden solicitar el cierre de su cuenta comunicándose con Plungers.</P>
      <P>
        Cierta información puede conservarse después del cierre de la cuenta cuando sea necesario para fines legales, contables, de
        seguridad, de prevención del fraude, de resolución de disputas u otros fines legítimos.
      </P>

      <H2 id="platform-changes">23. Cambios en la Plataforma</H2>
      <P>
        Plungers puede modificar, agregar, eliminar, suspender o descontinuar funciones de la Plataforma a medida que el servicio se desarrolle.
      </P>
      <P>
        Dado que Plungers es una plataforma en evolución, algunas funciones pueden introducirse de forma gradual o no estar disponibles
        en todas las ubicaciones.
      </P>

      <H2 id="terms-changes">24. Cambios en estos Términos</H2>
      <P>Podemos actualizar estos Términos periódicamente.</P>
      <P>
        Cuando se realicen cambios importantes, podremos avisarle a través de la Plataforma o por otros medios razonables.
      </P>
      <P>
        Si usted continúa utilizando Plungers después de que los Términos actualizados entren en vigor, se entenderá que los acepta, en
        la medida permitida por la legislación aplicable.
      </P>

      <H2 id="governing-law">25. Ley aplicable y controversias</H2>
      <P>
        Estos Términos se regirán por las leyes de <strong>{GOVERNING_JURISDICTION}</strong>, sin tener en cuenta los principios de
        conflicto de leyes, salvo que la legislación aplicable exija otra cosa.
      </P>
      <P>
        Cualquier controversia que surja de estos Términos o de la Plataforma, o que esté relacionada con ellos, se resolverá ante los
        tribunales o el foro de resolución de disputas ubicado en <strong>{DISPUTE_FORUM}</strong>, salvo que la legislación aplicable
        disponga otra cosa.
      </P>
      <Note>
        Cliente / asesoría legal: confirmar la jurisdicción aplicable y si debe incluirse arbitraje, mediación u otro proceso de
        resolución de disputas antes de la publicación.
      </Note>

      <H2 id="severability">26. Divisibilidad</H2>
      <P>
        Si se determina que alguna disposición de estos Términos es inválida o inejecutable, las demás disposiciones seguirán vigentes en
        la mayor medida permitida por la ley.
      </P>

      <H2 id="entire-agreement">27. Acuerdo completo</H2>
      <P>
        Estos Términos, junto con los términos o políticas adicionales que se incorporen expresamente a ellos, constituyen el acuerdo
        entre usted y Plungers con respecto a su uso de la Plataforma.
      </P>

      <H2 id="contact">28. Contáctenos</H2>
      <P>Si tiene preguntas sobre estos Términos, comuníquese con:</P>
      <P>
        <strong>{LEGAL_COMPANY_NAME}</strong>
        <br />
        {BUSINESS_ADDRESS}
        <br />
        {COMPANY_COUNTRY}
      </P>
      <P>
        <strong>Correo electrónico:</strong> {GENERAL_CONTACT_EMAIL}
      </P>
      <div className="mt-8">
        <Link href="/privacy" className="text-sm font-semibold text-[#006f6b] hover:text-[#00534d] underline underline-offset-4">
          Ver nuestra Política de privacidad →
        </Link>
      </div>
    </LegalShell>
  );
}
