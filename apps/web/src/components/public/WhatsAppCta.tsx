import styles from "./WhatsAppCta.module.css";

export const whatsappUrl =
  "https://wa.me/917065657041?text=Hi%20Aao%20College%2C%20I%20would%20like%20guidance%20on%20colleges%20and%20admissions.";

export function WhatsAppIcon({ size = 24 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="currentColor"
      aria-hidden="true"
    >
      <path d="M20.52 3.48A11.9 11.9 0 0 0 12.04 0C5.44 0 .07 5.37.07 11.97c0 2.11.55 4.17 1.6 5.99L0 24l6.2-1.63a11.95 11.95 0 0 0 5.83 1.49h.01C18.64 23.86 24 18.49 24 11.89a11.87 11.87 0 0 0-3.48-8.41ZM12.04 21.84a9.94 9.94 0 0 1-5.07-1.39l-.36-.21-3.68.96.98-3.58-.23-.37a9.9 9.9 0 0 1-1.52-5.28c0-5.49 4.47-9.96 9.97-9.96a9.9 9.9 0 0 1 7.05 2.92 9.89 9.89 0 0 1 2.91 7.05c0 5.49-4.47 9.96-9.95 9.96Zm5.46-7.46c-.3-.15-1.77-.87-2.04-.97-.28-.1-.48-.15-.68.15-.2.3-.77.97-.95 1.17-.17.2-.35.22-.65.07-.3-.15-1.26-.46-2.4-1.48-.88-.78-1.48-1.75-1.65-2.05-.18-.3-.02-.46.13-.61l.45-.52c.15-.18.2-.3.3-.5.1-.2.05-.37-.03-.52-.07-.15-.67-1.62-.92-2.22-.24-.58-.49-.5-.67-.51h-.57c-.2 0-.52.07-.8.37-.27.3-1.04 1.02-1.04 2.49 0 1.47 1.07 2.89 1.22 3.09.15.2 2.11 3.22 5.12 4.52.71.3 1.27.48 1.7.61.71.23 1.36.2 1.87.12.57-.08 1.77-.72 2.02-1.42.25-.7.25-1.3.17-1.42-.07-.13-.27-.2-.57-.35Z" />
    </svg>
  );
}

export function WhatsAppCta() {
  return (
    <a
      className={styles.floating}
      href={whatsappUrl}
      target="_blank"
      rel="noopener noreferrer"
      aria-label="Chat with Aao College on WhatsApp"
    >
      <WhatsAppIcon size={28} />
      <span className={styles.label}>Chat on WhatsApp</span>
    </a>
  );
}
