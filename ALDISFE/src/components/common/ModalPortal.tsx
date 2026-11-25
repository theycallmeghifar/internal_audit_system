"use client";

import { ReactNode, useEffect, useState } from "react";
import { createPortal } from "react-dom";

type ModalPortalProps = {
  children: ReactNode;
};

export default function ModalPortal({ children }: ModalPortalProps) {
  const [container, setContainer] = useState<HTMLElement | null>(null);

  useEffect(() => {
    let el = document.getElementById("aldis-modal-root");
    if (!el) {
      el = document.createElement("div");
      el.id = "aldis-modal-root";
      document.body.appendChild(el);
    }
    setContainer(el);
  }, []);

  if (!container) {
    return null;
  }

  return createPortal(children, container);
}
