import { T, enlaceWhatsApp, type Idioma } from "@/lib/i18n";

/** El icono de WhatsApp en su verde. */
export function GloboWhatsApp() {
  return (
    <svg className="globo-wa" viewBox="2.5 2.5 19 19" aria-hidden="true">
      <path className="globo" d="M3.5 20.5 4.8 16a8.5 8.5 0 1 1 3.2 3.2Z" />
      <path className="telefono" d="M9.2 8.2c-.5.3-.9.9-.8 1.7.3 2.9 2.9 5.5 5.8 5.8.8.1 1.4-.3 1.7-.8l.2-.8-2.1-1-.8 1c-1.4-.5-2.5-1.6-3-3l1-.8-1-2.1Z" />
    </svg>
  );
}

/** El icono y «Contactar»: abre la conversación con el mensaje ya escrito. */
export default function WhatsApp({ idioma, mensaje }: { idioma: Idioma; mensaje?: string }) {
  const t = T[idioma];
  return (
    <a className="whatsapp" target="_blank" rel="noreferrer" href={enlaceWhatsApp(mensaje ?? t.consulta)}
       aria-label={t.contactarPor} title={t.contactarPor}>
      <GloboWhatsApp />
      <span>{t.contactar}</span>
    </a>
  );
}
