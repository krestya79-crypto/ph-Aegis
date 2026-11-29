const form = document.getElementById("analysis-form");
const medCountInput = document.getElementById("med-count");
const medicationInputs = document.getElementById("medication-inputs");
const statusMsg = document.getElementById("status-msg");
const reportEl = document.getElementById("report");
const printBtn = document.getElementById("print-btn");

const startScanBtn = document.getElementById("start-scan-btn");
const stopScanBtn = document.getElementById("stop-scan-btn");
const scannerStatusEl = document.getElementById("scanner-status");
const scannerValueEl = document.getElementById("scanner-value");
const medicineResultEl = document.getElementById("medicine-result");
const qrFileInput = document.getElementById("qr-file-input");
const manualQrInput = document.getElementById("manual-qr-input");
const manualQrBtn = document.getElementById("manual-qr-btn");

const drugRequestForm = document.getElementById("drug-request-form");
const drugRequestStatus = document.getElementById("drug-request-status");
const drugRequestSubmitBtn = document.getElementById("drug-request-submit-btn");

const pharmaData = window.PHARMA_DATA || {};
const drugNames = pharmaData.drugNames || [];
const qrReady = Boolean(pharmaData.qrReady);
const reportBranding = pharmaData.reportBranding || "";

let qrScanner = null;
let cameraRunning = false;
let qrLibraryAvailable = false;
let nativeQrDetectorAvailable = false;
let activeCameraMode = null;
let nativeCameraStream = null;
let nativeScanFrameId = null;
let nativeVideoEl = null;
let nativeCanvasEl = null;
let nativeDetector = null;

const medicalChatForm = document.getElementById("medical-chat-form");
const medicalChatInput = document.getElementById("medical-chat-input");
const medicalChatHistory = document.getElementById("medical-chat-history");
const medicalChatSend = document.getElementById("medical-chat-send");
const ragStatus = document.getElementById("rag-status");

if (medicalChatForm) {
  fetch("/api/medical-chat/status").then((r) => r.json()).then((s) => {
    ragStatus.textContent = s.chunks ? `${s.chunks} source passages available` : "Official documents not ingested yet";
    ragStatus.classList.toggle("ok", s.chunks > 0);
  }).catch(() => { ragStatus.textContent = "Knowledge base unavailable"; });
  medicalChatForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    const question = medicalChatInput.value.trim();
    if (!question) return;
    medicalChatHistory.querySelector(".chat-empty")?.remove();
    const userMessage = document.createElement("div");
    userMessage.className = "chat-message user-message";
    userMessage.textContent = question;
    medicalChatHistory.appendChild(userMessage);
    medicalChatInput.value = "";
    medicalChatSend.disabled = true;
    const loading = document.createElement("div");
    loading.className = "chat-message assistant-message";
    loading.textContent = "Searching official medical sources…";
    medicalChatHistory.appendChild(loading);
    try {
      const response = await fetch("/api/medical-chat", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ question }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "The assistant is unavailable.");
      loading.textContent = data.answer;
      const sources = document.createElement("div");
      sources.className = "chat-sources";
      if (data.sources?.length) {
        const heading = document.createElement("strong"); heading.textContent = "Sources:"; sources.appendChild(heading);
        const list = document.createElement("ul");
        data.sources.forEach((source) => {
          const item = document.createElement("li");
          const link = document.createElement("a"); link.href = source.url; link.target = "_blank"; link.rel = "noopener noreferrer"; link.textContent = source.title;
          item.append(link, document.createTextNode(` — Authority: ${source.authority}; Page: ${source.page}; Published: ${source.published}`)); list.appendChild(item);
        });
        sources.appendChild(list);
      }
      const disclaimer = document.createElement("small"); disclaimer.className = "chat-disclaimer"; disclaimer.textContent = data.disclaimer; sources.appendChild(disclaimer);
      loading.appendChild(sources);
    } catch (error) {
      loading.textContent = error.message;
      loading.classList.add("chat-error");
    } finally {
      medicalChatSend.disabled = false;
      medicalChatInput.focus();
      medicalChatHistory.scrollTop = medicalChatHistory.scrollHeight;
    }
  });
}

function createMedicationSelect(index) {
  const wrapper = document.createElement("label");
  wrapper.textContent = `Medication ${index + 1}`;

  const select = document.createElement("select");
  select.name = "medication";

  const blank = document.createElement("option");
  blank.value = "";
  blank.textContent = "-- Select --";
  select.appendChild(blank);

  for (const med of drugNames) {
    const option = document.createElement("option");
    option.value = med;
    option.textContent = med;
    select.appendChild(option);
  }

  wrapper.appendChild(select);
  return wrapper;
}

function renderMedicationFields() {
  const count = Math.max(2, Math.min(8, Number(medCountInput.value) || 2));
  medCountInput.value = String(count);
  medicationInputs.innerHTML = "";

  for (let i = 0; i < count; i += 1) {
    medicationInputs.appendChild(createMedicationSelect(i));
  }
}

function setStatus(message, type = "") {
  statusMsg.textContent = message;
  statusMsg.className = `status ${type}`.trim();
}

function setScannerStatus(message, type = "") {
  scannerStatusEl.textContent = message;
  scannerStatusEl.className = `status ${type}`.trim();
}

function setScannedValue(value = "") {
  scannerValueEl.textContent = value ? `Scanned value: ${value}` : "";
}

function setDrugRequestStatus(message, type = "") {
  drugRequestStatus.textContent = message;
  drugRequestStatus.className = `status ${type}`.trim();
}

function getPayload() {
  const formData = new FormData(form);
  const medications = Array.from(form.querySelectorAll('select[name="medication"]'))
    .map((element) => element.value.trim())
    .filter(Boolean);

  return {
    patient_id: (formData.get("patient_id") || "").toString().trim(),
    patient_name: (formData.get("patient_name") || "").toString().trim(),
    age: Number(formData.get("age") || 0),
    weight: Number(formData.get("weight") || 0),
    allergies: formData.getAll("allergies").map((value) => value.toString().trim()).filter(Boolean),
    medications,
  };
}

function getDrugRequestPayload() {
  const formData = new FormData(drugRequestForm);

  return {
    drug_name: (formData.get("drug_name") || "").toString().trim(),
    active_ingredient: (formData.get("active_ingredient") || "").toString().trim(),
    dosage_strength: (formData.get("dosage_strength") || "").toString().trim(),
    manufacturer: (formData.get("manufacturer") || "").toString().trim(),
    category: (formData.get("category") || "").toString().trim(),
    usage_notes: (formData.get("usage_notes") || "").toString().trim(),
    user_email: (formData.get("user_email") || "").toString().trim(),
  };
}

function renderReport(data) {
  reportEl.classList.remove("empty");
  reportEl.innerHTML = "";

  const heading = document.createElement("h3");
  heading.textContent = `${data.app_name} Clinical Report`;

  const meta = document.createElement("p");
  meta.innerHTML = `<strong>Patient ID:</strong> ${data.patient_id} | <strong>Name:</strong> ${data.patient_name}<br><strong>Date:</strong> ${data.generated_at}`;

  const section = document.createElement("p");
  section.innerHTML = "<strong>Clinical Assessment:</strong>";

  const content = document.createElement("div");
  content.textContent = data.report;

  const footer = document.createElement("p");
  footer.className = "report-branding";
  footer.textContent = data.report_branding || reportBranding;

  reportEl.appendChild(heading);
  reportEl.appendChild(meta);
  reportEl.appendChild(section);
  reportEl.appendChild(content);
  reportEl.appendChild(footer);
}

function renderMedicineDetails(medicine) {
  medicineResultEl.classList.remove("empty");
  medicineResultEl.innerHTML = `
    <h3>${medicine.name}</h3>
    <div class="medicine-grid">
      <p><strong>Medicine ID:</strong> ${medicine.id}</p>
      <p><strong>Strength:</strong> ${medicine.strength}</p>
      <p><strong>Dosage Form:</strong> ${medicine.dosage_form}</p>
      <p><strong>Manufacturer:</strong> ${medicine.manufacturer}</p>
      <p><strong>Active Ingredient:</strong> ${medicine.active_ingredient}</p>
      <p><strong>Usage:</strong> ${medicine.usage}</p>
    </div>
    <p><strong>Warning:</strong> ${medicine.warning}</p>
    ${
      medicine.drug_details
        ? `
          <div class="medicine-extra">
            <h4>Drug Database Match</h4>
            <p><strong>Adult Max Dose:</strong> ${medicine.drug_details.max_dose_adult}</p>
            <p><strong>Child Max Dose:</strong> ${medicine.drug_details.max_dose_child}</p>
            <p><strong>Known Interactions:</strong> ${medicine.drug_details.interactions.join(", ")}</p>
          </div>
        `
        : ""
    }
  `;
}

function renderInvalidQr() {
  medicineResultEl.classList.remove("empty");
  medicineResultEl.innerHTML = `
    <h3>Invalid QR Code</h3>
    <p>The scanned value did not match any medicine in the demo catalog.</p>
    <p>Try another QR code, medicine ID, medicine name, or a supported medicine URL.</p>
  `;
}

async function submitAnalysis(event) {
  event.preventDefault();
  const payload = getPayload();

  if (!payload.patient_id || !payload.patient_name) {
    setStatus("Please provide patient ID and patient name.", "error");
    return;
  }

  if (payload.medications.length < 2) {
    setStatus("Please select at least two medications.", "error");
    return;
  }

  setStatus("Processing clinical analysis...");
  printBtn.disabled = true;

  try {
    const response = await fetch("/api/analyze", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });

    const data = await response.json();
    if (!response.ok) {
      throw new Error(data.error || "Analysis failed.");
    }

    renderReport(data);
    setStatus("Clinical report generated.", "ok");
    printBtn.disabled = false;
  } catch (error) {
    setStatus(error.message || "Unexpected error.", "error");
  }
}

function canUseQrLibrary() {
  return typeof window.Html5Qrcode === "function";
}

function canUseNativeQrDetector() {
  return typeof window.BarcodeDetector === "function";
}

function updateScannerButtons() {
  startScanBtn.disabled = !qrReady || cameraRunning || (!qrLibraryAvailable && !nativeQrDetectorAvailable);
  stopScanBtn.disabled = !cameraRunning;
  qrFileInput.disabled = !qrReady || (!qrLibraryAvailable && !nativeQrDetectorAvailable);
  manualQrBtn.disabled = !qrReady;
  manualQrInput.disabled = !qrReady;
}

async function stopCameraScan() {
  if (!cameraRunning) {
    cameraRunning = false;
    activeCameraMode = null;
    updateScannerButtons();
    return;
  }

  try {
    if (activeCameraMode === "html5" && qrScanner) {
      await qrScanner.stop();
      await qrScanner.clear();
    }

    if (activeCameraMode === "native") {
      if (nativeScanFrameId) {
        window.cancelAnimationFrame(nativeScanFrameId);
        nativeScanFrameId = null;
      }

      if (nativeVideoEl) {
        nativeVideoEl.pause();
        nativeVideoEl.srcObject = null;
      }

      if (nativeCameraStream) {
        for (const track of nativeCameraStream.getTracks()) {
          track.stop();
        }
        nativeCameraStream = null;
      }

      const qrReader = document.getElementById("qr-reader");
      if (qrReader) {
        qrReader.innerHTML = "";
      }
    }
  } catch (error) {
    console.error("Failed to stop camera scan", error);
  } finally {
    cameraRunning = false;
    activeCameraMode = null;
    updateScannerButtons();
  }
}

async function lookupMedicine(qrCode) {
  const normalizedQrCode = String(qrCode || "").trim();
  if (!normalizedQrCode) {
    renderInvalidQr();
    setScannerStatus("Please enter or scan a QR code value.", "error");
    return;
  }

  setScannedValue(normalizedQrCode);
  setScannerStatus("Scanning...", "pending");

  try {
    const response = await fetch("/api/medicines/lookup", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ qr_code: normalizedQrCode }),
    });

    const data = await response.json();
    if (!response.ok) {
      throw new Error(data.error || "Invalid QR Code");
    }

    renderMedicineDetails(data.medicine);
    setScannerStatus("Medicine Found", "ok");
  } catch (error) {
    renderInvalidQr();
    setScannerStatus(error.message || "Invalid QR Code", "error");
  }
}

async function handleScanSuccess(decodedText) {
  await stopCameraScan();
  await lookupMedicine(decodedText);
}

function initializeQrSupport() {
  qrLibraryAvailable = canUseQrLibrary();
  nativeQrDetectorAvailable = canUseNativeQrDetector();

  if (nativeQrDetectorAvailable) {
    nativeDetector = new window.BarcodeDetector({ formats: ["qr_code"] });
  }

  updateScannerButtons();

  if (!qrReady) {
    return;
  }

  if (!qrLibraryAvailable && !nativeQrDetectorAvailable) {
    setScannerStatus(
      "Camera scanning is unavailable because no QR scanner engine loaded. You can still paste the QR value manually.",
      "error"
    );
    return;
  }

  if (nativeQrDetectorAvailable && !qrLibraryAvailable) {
    setScannerStatus("Native QR scanner ready. Camera and image scanning should work in this browser.", "ok");
  }
}

async function startCameraScan() {
  if (!qrReady) {
    setScannerStatus("QR scanning is not available right now.", "error");
    return;
  }

  try {
    setScannerStatus("Scanning...", "pending");
    setScannedValue("");

    if (nativeQrDetectorAvailable) {
      await startNativeCameraScan();
      return;
    }

    if (!canUseQrLibrary()) {
      setScannerStatus("QR library is still loading. Please try again in a moment.", "error");
      return;
    }

    if (!qrScanner) {
      qrScanner = new Html5Qrcode("qr-reader");
    }

    await qrScanner.start(
      { facingMode: "environment" },
      { fps: 10, qrbox: { width: 220, height: 220 } },
      handleScanSuccess,
      () => {}
    );
    activeCameraMode = "html5";
    cameraRunning = true;
    updateScannerButtons();
  } catch (error) {
    cameraRunning = false;
    activeCameraMode = null;
    updateScannerButtons();
    setScannerStatus("Camera could not start. Check camera permission and try again.", "error");
  }
}

async function handleFileScan(event) {
  const [file] = event.target.files || [];
  if (!file) {
    return;
  }

  if (!qrReady) {
    setScannerStatus("QR scanning is not available right now.", "error");
    return;
  }

  try {
    await stopCameraScan();
    setScannerStatus("Scanning...", "pending");
    const decodedText = nativeQrDetectorAvailable
      ? await scanFileWithNativeDetector(file)
      : await scanFileWithHtml5Library(file);
    await lookupMedicine(decodedText);
  } catch (error) {
    renderInvalidQr();
    setScannerStatus(error.message || "Invalid QR Code", "error");
  } finally {
    event.target.value = "";
  }
}

async function handleManualLookup() {
  await lookupMedicine(manualQrInput.value);
}

async function startNativeCameraScan() {
  const qrReader = document.getElementById("qr-reader");
  qrReader.innerHTML = "";

  nativeVideoEl = document.createElement("video");
  nativeVideoEl.setAttribute("playsinline", "true");
  nativeVideoEl.muted = true;
  nativeVideoEl.autoplay = true;
  nativeVideoEl.className = "qr-video";
  qrReader.appendChild(nativeVideoEl);

  nativeCanvasEl = document.createElement("canvas");
  nativeCanvasEl.hidden = true;

  nativeCameraStream = await navigator.mediaDevices.getUserMedia({
    video: { facingMode: { ideal: "environment" } },
    audio: false,
  });

  nativeVideoEl.srcObject = nativeCameraStream;
  await nativeVideoEl.play();

  activeCameraMode = "native";
  cameraRunning = true;
  updateScannerButtons();
  nativeScanLoop();
}

async function nativeScanLoop() {
  if (!cameraRunning || activeCameraMode !== "native" || !nativeDetector || !nativeVideoEl) {
    return;
  }

  try {
    if (nativeVideoEl.readyState >= 2) {
      const codes = await nativeDetector.detect(nativeVideoEl);
      const qrCode = Array.isArray(codes) ? codes.find((code) => code.rawValue) : null;
      if (qrCode?.rawValue) {
        await handleScanSuccess(qrCode.rawValue);
        return;
      }
    }
  } catch (error) {
    console.error("Native QR scan failed", error);
  }

  nativeScanFrameId = window.requestAnimationFrame(() => {
    nativeScanLoop();
  });
}

async function scanFileWithHtml5Library(file) {
  if (!canUseQrLibrary()) {
    throw new Error("QR library is not available for image scanning.");
  }

  if (!qrScanner) {
    qrScanner = new Html5Qrcode("qr-reader");
  }

  return qrScanner.scanFile(file, true);
}

async function scanFileWithNativeDetector(file) {
  if (!nativeDetector) {
    throw new Error("Native QR detector is not available.");
  }

  const bitmap = await createImageBitmap(file);
  const canvas = nativeCanvasEl || document.createElement("canvas");
  const context = canvas.getContext("2d", { willReadFrequently: true });
  canvas.width = bitmap.width;
  canvas.height = bitmap.height;
  context.drawImage(bitmap, 0, 0);

  const detectedCodes = await nativeDetector.detect(canvas);
  bitmap.close();

  const qrCode = Array.isArray(detectedCodes) ? detectedCodes.find((code) => code.rawValue) : null;
  if (!qrCode?.rawValue) {
    throw new Error("Could not read a QR code from that image.");
  }

  return qrCode.rawValue;
}

async function submitDrugRequest(event) {
  event.preventDefault();
  const payload = getDrugRequestPayload();

  if (!payload.drug_name) {
    setDrugRequestStatus("Drug Name is required.", "error");
    return;
  }

  setDrugRequestStatus("Sending request to developer...", "pending");
  drugRequestSubmitBtn.disabled = true;

  try {
    const response = await fetch("/api/drug-request", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });

    const data = await response.json();
    if (!response.ok) {
      throw new Error(data.error || "Failed to send request. Please try again.");
    }

    drugRequestForm.reset();
    setDrugRequestStatus(
      data.message || "Your drug request has been sent to the developer successfully.",
      "ok"
    );
  } catch (error) {
    setDrugRequestStatus(error.message || "Failed to send request. Please try again.", "error");
  } finally {
    drugRequestSubmitBtn.disabled = false;
  }
}

medCountInput.addEventListener("input", renderMedicationFields);
form.addEventListener("submit", submitAnalysis);
printBtn.addEventListener("click", () => window.print());
startScanBtn.addEventListener("click", startCameraScan);
stopScanBtn.addEventListener("click", stopCameraScan);
qrFileInput.addEventListener("change", handleFileScan);
manualQrBtn.addEventListener("click", handleManualLookup);
manualQrInput.addEventListener("keydown", (event) => {
  if (event.key === "Enter") {
    event.preventDefault();
    handleManualLookup();
  }
});
drugRequestForm.addEventListener("submit", submitDrugRequest);

window.addEventListener("load", initializeQrSupport);

renderMedicationFields();
initializeQrSupport();
