import Image from "next/image";

export function Brand() {
  return (
    <span className="brand-lockup">
      <span className="brand-symbol" aria-hidden="true">
        <Image src="/nobglogo.png" alt="" width={80} height={80} />
      </span>
      <span className="brand-wordmark">
        <span>Aao</span>
        <span>College</span>
      </span>
    </span>
  );
}
