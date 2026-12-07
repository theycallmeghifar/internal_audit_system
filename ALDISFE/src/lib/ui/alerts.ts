import SweetAlert from "sweetalert2";

const Swal = SweetAlert.mixin({
  buttonsStyling: true,
  confirmButtonColor: "#3f6ad8",
  cancelButtonColor: "#6c757d",
  denyButtonColor: "#c0392b",
  confirmButtonText: "OK",
  cancelButtonText: "Cancel",
  denyButtonText: "No",
  reverseButtons: true,
  focusCancel: true,
  allowOutsideClick: false,
  heightAuto: false,
  didOpen: (popup) => {
    popup.style.borderRadius = "0.5rem";
    popup.style.fontFamily = "inherit";
    const title = popup.querySelector(".swal2-title")?.textContent ?? "";
    const destructive = /\b(delete|deactivate|remove)\b/i.test(title);
    const buttons = [
      { element: SweetAlert.getConfirmButton(), color: destructive ? "#c0392b" : "#3f6ad8" },
      { element: SweetAlert.getCancelButton(), color: "#6c757d" },
      { element: SweetAlert.getDenyButton(), color: "#c0392b" },
    ];
    for (const { element, color } of buttons) {
      if (!element) continue;
      element.style.setProperty("background-color", color, "important");
      element.style.setProperty("background-image", "none", "important");
      element.style.setProperty("color", "#fff", "important");
      element.style.setProperty("border", `1px solid ${color}`, "important");
      element.style.setProperty("border-radius", "0.25rem", "important");
      element.style.setProperty("padding", "0.625rem 1.25rem", "important");
      element.style.setProperty("font-weight", "500", "important");
      element.style.setProperty("opacity", "1", "important");
    }
  },
});

export default Swal;
