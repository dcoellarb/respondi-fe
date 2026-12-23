import { Breadcrumbs } from "@/components/marketing/breadcrumbs";
import { TextLink } from "@/components/marketing/text-link";
import { publicMetadata } from "@/lib/metadata";
import { site } from "@/lib/site";

export const metadata = publicMetadata({
  title: "Términos y condiciones",
  description: `Términos y condiciones de Respondi. Precio de lanzamiento: ${site.priceLabel}.`,
  path: "/terminos",
});

export default function TermsPage() {
  return (
    <article className="mx-auto flex w-full max-w-3xl flex-col gap-6 px-4 py-8 md:px-6">
      <Breadcrumbs
        items={[{ name: "Términos y condiciones", path: "/terminos" }]}
      />
      <h1 className="text-page-title">Términos y condiciones</h1>
      <p className="text-meta text-muted">
        Vigencia: {site.termsEffectiveDate} · Versión: {site.termsVersion}.
      </p>

      <section className="flex flex-col gap-3">
        <h2 className="text-section">Quién presta el servicio</h2>
        <p className="text-body text-ink">
          Respondi es un servicio prestado por {site.legalName},{" "}
          {site.legalIdLabel} {site.legalId}, con domicilio en{" "}
          {site.legalDomicile}, y contacto en{" "}
          <a
            href={`mailto:${site.contactEmail}`}
            className="font-semibold text-brand underline underline-offset-4"
          >
            {site.contactEmail}
          </a>
          . Al crear una cuenta aceptas estos Términos. Si actúas por un
          negocio, debes contar con autorización para hacerlo. La contratación
          de un plan y cualquier cargo se confirman en el proceso de
          suscripción.
        </p>
      </section>

      <section className="flex flex-col gap-3">
        <h2 className="text-section">Qué incluye Respondi</h2>
        <p className="text-body text-ink">
          Respondi automatiza respuestas a consultas frecuentes recibidas por
          WhatsApp, Messenger e Instagram, usando la información que el negocio
          configura. Por defecto responde en el idioma en que escribe el
          cliente; también puedes elegir que responda siempre en español o en
          inglés. Para activarlo debes vincular una cuenta compatible y
          mantener las autorizaciones correspondientes. Las respuestas
          automáticas pueden contener errores: atiende tú las consultas que
          requieran intervención humana. Si respondes manualmente una
          conversación, Respondi pausa sus respuestas automáticas en esa
          conversación durante una hora.
        </p>
      </section>

      <section className="flex flex-col gap-3">
        <h2 className="text-section">Información de tu negocio</h2>
        <p className="text-body text-ink">
          La información que ingresas (horarios, precios, productos,
          direcciones y preguntas frecuentes) es responsabilidad exclusiva del
          negocio, incluida su veracidad, exactitud y actualización. Respondi
          responde con base en esa información y no es responsable de errores,
          precios o compromisos que resulten de datos incompletos, incorrectos
          o desactualizados.
        </p>
      </section>

      <section className="flex flex-col gap-3">
        <h2 className="text-section">
          Conexión con WhatsApp, Messenger e Instagram
        </h2>
        <p className="text-body text-ink">
          Respondi no garantiza la conexión ni la disponibilidad continua de
          WhatsApp, Messenger o Instagram. Cada plataforma tiene sus propios
          requisitos, verificaciones, límites y políticas, y puede rechazar,
          limitar, suspender o desconectar una cuenta o un número. Los
          problemas que vengan de la configuración de tu cuenta en esas
          plataformas o de sus decisiones no son responsabilidad de Respondi ni
          dan derecho a reembolso.
        </p>
      </section>

      <section className="flex flex-col gap-3">
        <h2 className="text-section">Cuenta y uso permitido</h2>
        <p className="text-body text-ink">
          Protege tus credenciales, informa cualquier acceso no autorizado y
          conecta únicamente cuentas que estés autorizado a gestionar. Usa
          Respondi de conformidad con la ley y las políticas de cada
          plataforma conectada (WhatsApp, Messenger, Instagram).
          Quedan prohibidos el envío de spam, la suplantación, el fraude y el
          uso del servicio para recopilar o tratar datos de forma ilícita. El
          negocio conserva la titularidad de la información que proporciona y
          autoriza su uso para prestar el servicio contratado.
        </p>
      </section>

      <section className="flex flex-col gap-3">
        <h2 className="text-section">Suscripción, cobros y cancelación</h2>
        <p className="text-body text-ink">
          El precio de lanzamiento es desde USD {site.priceAmount} + IVA al
          mes. El precio total, con los impuestos aplicables, se muestra antes
          de pagar. La suscripción se renueva de forma automática en cada
          período (mensual o anual, según el plan) hasta que la canceles. El
          primer cobro se realiza al confirmar la contratación del plan. Los
          medios de pago y la facturación disponibles se muestran en el
          proceso de suscripción. El plan incluye las respuestas automáticas
          por WhatsApp, Messenger e Instagram con la información que configures
          sobre tu negocio.
        </p>
        <p className="text-body text-ink">
          Cada plan incluye un número máximo de respuestas automáticas por mes
          calendario. Al alcanzarlo, Respondi deja de responder hasta el inicio
          del mes siguiente o hasta que mejores tu plan. Las respuestas no
          usadas no se acumulan. Podemos cambiar los precios avisándote con al
          menos 30 días de anticipación; el nuevo precio se aplica desde la
          siguiente renovación.
        </p>
        <p className="text-body text-ink">
          Puedes cancelar tu suscripción en cualquier momento desde la pantalla
          Suscripción de tu cuenta, o escribiendo a{" "}
          <a
            href={`mailto:${site.contactEmail}`}
            className="font-semibold text-brand underline underline-offset-4"
          >
            {site.contactEmail}
          </a>
          . Al cancelar no se realizan nuevos cobros, y mantienes el servicio
          hasta el final del período ya pagado. Los pagos realizados no son
          reembolsables, salvo cuando la ley disponga lo contrario. Se
          respetan los derechos que correspondan por ley.
        </p>
      </section>

      <section className="flex flex-col gap-3">
        <h2 className="text-section">
          Costos de Meta (WhatsApp, Messenger, Instagram)
        </h2>
        <p className="text-body text-ink">
          Al conectar WhatsApp, Messenger o Instagram, Meta puede pedirte que
          agregues un método de pago en tu cuenta de Meta. Ese método de pago
          lo gestionas tú directamente con Meta.{" "}
          <strong className="font-semibold">
            Respondi no cobra por los mensajes de Meta, no administra ese medio
            de pago y no es responsable de los cargos que Meta aplique a tu
            método de pago, ni del uso que Meta haga de esos datos de pago.
          </strong>
        </p>
        <p className="text-body text-ink">
          Según la política de precios vigente de Meta, cada número de negocio
          suele incluir un cupo mensual gratuito de mensajes de servicio (hoy:
          los primeros 1.000 mensajes de servicio por mes y por número). Los
          planes básicos de Respondi están pensados para mantener el uso dentro
          de ese tipo de cupo, de modo que, en condiciones normales de
          mensajes de servicio y sin exceder ese límite, no deberían generarse
          cargos de Meta por esos mensajes. Meta puede cambiar sus reglas,
          cupos y tarifas en cualquier momento.
        </p>
        <p className="text-body text-ink">
          Planes o volúmenes mayores, el envío de plantillas (por ejemplo
          marketing, utilidad o autenticación) u otros usos fuera del cupo
          gratuito pueden generar gastos facturados por Meta según sus
          condiciones. Esos cargos, si los hubiera, son entre tú y Meta; no
          forman parte del precio de Respondi y Respondi no los reembolsa.
        </p>
        <p className="text-body text-ink">
          Consulta las condiciones y precios oficiales de Meta, que prevalecen
          sobre cualquier resumen aquí:{" "}
          <a
            href="https://developers.facebook.com/docs/whatsapp/pricing"
            target="_blank"
            rel="noopener noreferrer"
            className="font-semibold text-brand underline underline-offset-4"
          >
            Precios de WhatsApp Business Platform
          </a>
          {" · "}
          <a
            href="https://www.whatsapp.com/legal/business-terms"
            target="_blank"
            rel="noopener noreferrer"
            className="font-semibold text-brand underline underline-offset-4"
          >
            Términos de WhatsApp Business
          </a>
          .
        </p>
      </section>

      <section className="flex flex-col gap-3">
        <h2 className="text-section">Datos y mensajes</h2>
        <p className="text-body text-ink">
          Respondi no guarda en su base de datos los mensajes entrantes ni
          salientes. El contenido se procesa para prestar el servicio según la{" "}
          <TextLink href="/privacidad">Política de privacidad</TextLink> y,
          cuando corresponda, el acuerdo de encargo de tratamiento entre
          Respondi y el negocio. El negocio debe contar con una base legítima
          para tratar los datos de sus clientes y facilitarles la información
          aplicable.
        </p>
      </section>

      <section className="flex flex-col gap-3">
        <h2 className="text-section">Disponibilidad y responsabilidad</h2>
        <p className="text-body text-ink">
          Respondi se ofrece tal como está y puede tener interrupciones,
          mantenimientos o fallas, sin garantía de funcionamiento continuo. En
          la medida que permita la ley, Respondi no responde por daños
          indirectos, como ventas o clientes perdidos, y su responsabilidad
          total se limita a lo que hayas pagado por el servicio en el último
          mes.
        </p>
      </section>

      <section className="flex flex-col gap-3">
        <h2 className="text-section">Suspensión, cierre y cambios</h2>
        <p className="text-body text-ink">
          Podemos suspender el servicio por uso ilícito, riesgo de seguridad o
          incumplimiento de pago, con aviso y oportunidad de subsanar cuando
          corresponda. Informaremos los cambios relevantes y su fecha de
          vigencia por correo electrónico a la dirección de tu cuenta o
          mediante un aviso visible en el servicio. El cierre de la cuenta y
          el tratamiento posterior de los datos se rigen por la{" "}
          <TextLink href="/privacidad">Política de privacidad</TextLink> y el
          acuerdo aplicable.
        </p>
      </section>

      <section className="flex flex-col gap-3">
        <h2 className="text-section">Reclamos</h2>
        <p className="text-body text-ink">
          Escríbenos a{" "}
          <a
            href={`mailto:${site.contactEmail}`}
            className="font-semibold text-brand underline underline-offset-4"
          >
            {site.contactEmail}
          </a>{" "}
          para consultas sobre el servicio, cobros o cancelaciones. Se aplica
          la legislación ecuatoriana, sin limitar los derechos ni las vías de
          reclamación que correspondan.
        </p>
      </section>
    </article>
  );
}
