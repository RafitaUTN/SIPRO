export const BarcodeFormat = { Ean13: 'ean13', Ean8: 'ean8', UpcA: 'upca', UpcE: 'upce', Code128: 'code128' };

export const BarcodeScanner = {
  scan(): Promise<{ barcodes: { rawValue: string }[] }> {
    return new Promise(resolve => {
      const overlay = document.createElement('div');
      overlay.className = 'demo-scanner-overlay';
      const panel = document.createElement('section');
      panel.className = 'demo-scanner-panel';
      panel.setAttribute('role', 'dialog');
      panel.setAttribute('aria-label', 'Escáner de código');
      const title = document.createElement('h2'); title.textContent = 'Escáner de código';
      const description = document.createElement('p'); description.textContent = 'Selecciona un código o escríbelo para continuar.';
      const viewfinder = document.createElement('div'); viewfinder.className = 'demo-viewfinder';
      const bars = document.createElement('span'); bars.className = 'demo-bars'; viewfinder.append(bars);
      const input = document.createElement('input'); input.placeholder = 'Código de barras'; input.setAttribute('aria-label', 'Código de barras');
      const actions = document.createElement('div'); actions.className = 'demo-scan-actions';
      function finish(code: string) { overlay.remove(); resolve({ barcodes: code ? [{ rawValue: code }] : [] }); }
      function button(label: string, code: string) {
        const el = document.createElement('button'); el.textContent = label; el.onclick = () => finish(code); actions.append(el);
      }
      button('Producto existente', '7441000000001');
      button('Código nuevo', '7441999000001');
      const confirm = document.createElement('button'); confirm.className = 'primary'; confirm.textContent = 'Usar código escrito';
      confirm.onclick = () => { if (input.value.trim()) finish(input.value.trim()); };
      const cancel = document.createElement('button'); cancel.textContent = 'Cancelar'; cancel.onclick = () => finish('');
      input.onkeydown = event => { if (event.key === 'Enter') confirm.click(); };
      panel.append(title, description, viewfinder, input, actions, confirm, cancel);
      overlay.append(panel); document.body.append(overlay);
    });
  }
};
