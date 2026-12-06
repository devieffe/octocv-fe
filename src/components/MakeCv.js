import React, { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import { useDispatch, useSelector } from "react-redux";
import { AnimatePresence, motion } from "framer-motion";
import {
  Compass,
  ChevronDown,
  Upload,
  Download,
  CheckCircle2,
  ImagePlus,
  FileText,
  Sparkles,
  X,
} from "lucide-react";
import axiosInstance, { publicApi } from "../api/axiosInstance";
import {
  setCareerPath,
  setProcessing,
  setGeneratedCV,
} from "../slices/cvSlice";
import { useTheme } from "../context/ThemeContext";
import { getApiErrorMessage } from "../utils/apiError";
import DashboardDialog from "./DashboardDialog";

const steps = [
  {
    title: "Choose Career Path",
    description: "Select the role you are preparing your resume for.",
    icon: Compass,
  },
  {
    title: "Upload Your CV",
    description: "Upload your existing resume in PDF, DOC, or DOCX format (up to 5 MB).",
    icon: Upload,
  },
  {
    title: "Local CV review",
    description: "OctoCV reads your document locally and points out sections you may want to strengthen.",
    icon: CheckCircle2,
  },
  {
    title: "Download & Apply",
    description: "Download a formatted DOCX or PDF using details found in your resume.",
    icon: Download,
  },
];

const DEFAULT_CV_TEMPLATES = [
  { id: "modern", name: "Modern Two-Column", description: "Clean layout with a skills sidebar." },
  { id: "compact", name: "Compact Professional", description: "Concise, space-efficient two-column layout." },
  { id: "centered", name: "Centered Sections", description: "Centered profile with shaded section bars." },
  { id: "developer", name: "Developer Standard", description: "Technical resume with prominent skills." },
  { id: "classic", name: "Classic Serif", description: "Traditional single-column typography." },
];

const TemplatePreview = ({ templateId }) => {
  const line = (width = "w-full", color = "bg-slate-200") => (
    <div className={`h-1 ${width} ${color} rounded-full`} />
  );

  if (templateId === "modern" || templateId === "compact") {
    return (
      <div className={`aspect-[0.8] w-full rounded-md border border-slate-200 bg-white p-2 ${templateId === "compact" ? "space-y-1" : "space-y-2"}`} aria-hidden="true">
        <div className="flex justify-between gap-2">
          <div className="w-2/3 space-y-1">
            {line("w-4/5", templateId === "compact" ? "bg-slate-700" : "bg-slate-800")}
            {line("w-1/2", "bg-slate-400")}
            {line("w-full")}
          </div>
          <div className="w-1/3 space-y-1">{line()}{line("w-4/5")}{line("w-3/4")}</div>
        </div>
        <div className="grid grid-cols-[2fr_1fr] gap-2 pt-1">
          <div className="space-y-1.5">
            {line("w-2/3", templateId === "compact" ? "bg-slate-700" : "bg-sky-500")}
            {line()}{line("w-5/6")}{line("w-4/5")}{line()}{line("w-3/4")}
          </div>
          <div className="space-y-1.5">
            {line("w-3/4", templateId === "compact" ? "bg-slate-700" : "bg-sky-500")}
            {line("w-4/5")}{line("w-2/3")}{line("w-3/4")}{line("w-4/5")}
          </div>
        </div>
      </div>
    );
  }

  if (templateId === "centered") {
    return (
      <div className="aspect-[0.8] w-full rounded-md border border-slate-200 bg-white p-2 space-y-2" aria-hidden="true">
        <div className="mx-auto w-2/3 space-y-1 pt-1">{line("w-full", "bg-slate-700")}{line("w-4/5 mx-auto", "bg-slate-300")}</div>
        {[0, 1, 2, 3].map((item) => (
          <div key={item} className="space-y-1">
            {line("w-full", "bg-slate-300")}{line("w-11/12")}{line("w-4/5")}
          </div>
        ))}
      </div>
    );
  }

  if (templateId === "developer") {
    return (
      <div className="aspect-[0.8] w-full rounded-md border border-slate-200 bg-white p-2 space-y-2" aria-hidden="true">
        <div className="space-y-1">{line("w-3/4", "bg-slate-800")}{line("w-1/2", "bg-slate-400")}</div>
        {[0, 1, 2, 3].map((item) => (
          <div key={item} className="space-y-1">
            {line("w-2/5", "bg-blue-500")}{line()}{line("w-5/6")}
          </div>
        ))}
      </div>
    );
  }

  return (
    <div className="aspect-[0.8] w-full rounded-md border border-slate-200 bg-white p-2 font-serif space-y-2" aria-hidden="true">
      <div className="mx-auto w-2/3 space-y-1 pt-1">{line("w-4/5 mx-auto", "bg-slate-700")}{line("w-full", "bg-slate-400")}</div>
      {[0, 1, 2, 3].map((item) => (
        <div key={item} className="space-y-1">
          {line("w-1/3", "bg-slate-600")}{line()}{line("w-11/12")}
        </div>
      ))}
    </div>
  );
};

const MAX_FILE_SIZE_MB = 5;
const ALLOWED_TYPES = [
  "application/pdf",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "application/msword",
];
const ALLOWED_EXTS = [".pdf", ".doc", ".docx"];

const MakeCv = () => {
  const dispatch = useDispatch();
  const isAuthenticated = useSelector((state) => state.auth.isAuthenticated);
  const savedCareerPath = useSelector((state) => state.cv.careerPath);
  const { theme } = useTheme();
  const isDark = theme === "dark";
  const cvEngine = "native";

  const [cvTemplates, setCvTemplates] = useState(DEFAULT_CV_TEMPLATES);
  const [accountCvData, setAccountCvData] = useState(null);
  const [selectedTemplateId, setSelectedTemplateId] = useState(() => {
    const savedTemplate = localStorage.getItem("cvTemplateId");
    return DEFAULT_CV_TEMPLATES.some((template) => template.id === savedTemplate)
      ? savedTemplate
      : "modern";
  });
  const [careerPaths, setCareerPaths] = useState([]);
  const [languages, setLanguages] = useState([]);
  const [selectedCareerPath, setSelectedCareerPath] = useState(savedCareerPath || "");
  const [selectedLanguage, setSelectedLanguage] = useState("");
  const [downloadUrl, setDownloadUrl] = useState("");
  const [previewResult, setPreviewResult] = useState(null);
  const [generationResult, setGenerationResult] = useState(null);
  const [outputFormat, setOutputFormat] = useState("docx");
  const [isLoading, setIsLoading] = useState(false);
  const [file, setFile] = useState(null);
  const [photo, setPhoto] = useState(null);
  const [photoPreview, setPhotoPreview] = useState("");
  const [error, setError] = useState("");
  const [testsIncomplete, setTestsIncomplete] = useState(false);

  useEffect(() => {
    return () => {
      if (photoPreview) URL.revokeObjectURL(photoPreview);
    };
  }, [photoPreview]);

  useEffect(() => {
    let active = true;

    publicApi
      .get("/api/cv-templates/")
      .then((res) => {
        if (active && Array.isArray(res.data) && res.data.length) {
          setCvTemplates(res.data);
          setSelectedTemplateId((current) =>
            res.data.some((template) => template.id === current) ? current : res.data[0].id
          );
        }
      })
      .catch(() => {});

    if (isAuthenticated) {
      axiosInstance
        .get("/api/cv-account-data/")
        .then((res) => {
          if (active) setAccountCvData(res.data);
        })
        .catch(() => {});

      axiosInstance
        .get("/api/passed-tests/")
        .then((res) => {
          if (active && Array.isArray(res.data?.response)) {
            const allPassed = res.data.response.every(Boolean);
            setTestsIncomplete(!allPassed);
          }
        })
        .catch(() => {});
    }

    publicApi
      .get("/api/career/")
      .then((res) => {
        if (active) setCareerPaths(res.data || []);
      })
      .catch(() => {
        if (active) setError("Failed to load career paths. Please try again later.");
      });

    publicApi
      .get("/api/languages/")
      .then((res) => {
        if (active) {
          const langs = res.data || [];
          setLanguages(langs);
          if (langs.length > 0) {
            const english = langs.find((l) => l.language === "English") || langs[0];
            setSelectedLanguage((prev) => prev || english.language);
          }
        }
      })
      .catch(() => {
        if (active) setError("Failed to load languages. Please try again later.");
      });

    const cachedPath = localStorage.getItem("selectedCareerPath");
    if (cachedPath) {
      setSelectedCareerPath(cachedPath);
      dispatch(setCareerPath(cachedPath));
    }

    return () => {
      active = false;
    };
  }, [dispatch, isAuthenticated]);

  const handleCareerPathChange = (e) => {
    const value = e.target.value;
    setSelectedCareerPath(value);
    dispatch(setCareerPath(value));
    localStorage.setItem("selectedCareerPath", value);
  };

  const handleFileChange = (event) => {
    const selected = event.target.files?.[0];
    if (!selected) return;

    const lowerName = selected.name.toLowerCase();
    const hasValidExt = ALLOWED_EXTS.some((ext) => lowerName.endsWith(ext));
    const hasValidType = !selected.type || ALLOWED_TYPES.includes(selected.type);
    const isValidSize = selected.size <= MAX_FILE_SIZE_MB * 1024 * 1024;

    if (!hasValidExt || !hasValidType) {
      setError("Invalid file type. Only PDF, DOC, and DOCX files are allowed.");
      setFile(null);
      return;
    }

    if (!isValidSize) {
      setError(`File size exceeds the ${MAX_FILE_SIZE_MB} MB limit.`);
      setFile(null);
      return;
    }

    setError("");
    setPreviewResult(null);
    setDownloadUrl("");
    setGenerationResult(null);
    setFile(selected);
  };

  const handlePhotoChange = (event) => {
    const selected = event.target.files?.[0];
    if (!selected) return;

    const lowerName = selected.name.toLowerCase();
    const validExt = [".png", ".jpg", ".jpeg"].some((ext) => lowerName.endsWith(ext));
    const validSize = selected.size <= MAX_FILE_SIZE_MB * 1024 * 1024;

    if (!validExt) {
      setError("Invalid photo format. Only PNG and JPG/JPEG images are allowed.");
      return;
    }
    if (!validSize) {
      setError(`Photo size exceeds the ${MAX_FILE_SIZE_MB} MB limit.`);
      return;
    }

    if (photoPreview) URL.revokeObjectURL(photoPreview);
    setError("");
    setPhoto(selected);
    setPhotoPreview(URL.createObjectURL(selected));
  };

  const handleRemovePhoto = () => {
    if (photoPreview) URL.revokeObjectURL(photoPreview);
    setPhoto(null);
    setPhotoPreview("");
  };

  const handleUpload = async (e) => {
    e.preventDefault();

    if (!file) {
      setError("Please select a CV file to upload.");
      return;
    }

    if (!isAuthenticated) {
      const formData = new FormData();
      formData.append("file", file);
      setError("");
      setIsLoading(true);
      try {
        const res = await publicApi.post("/api/preview-cv-check/", formData);
        setPreviewResult(res.data);
      } catch (err) {
        setError(getApiErrorMessage(err, "Could not check your CV file."));
      } finally {
        setIsLoading(false);
      }
      return;
    }

    if (!selectedCareerPath) {
      setError("Please select a career path.");
      return;
    }
    if (!selectedLanguage) {
      setError("Please select a CV language.");
      return;
    }

    const formData = new FormData();
    formData.append("file", file);
    formData.append("job_title", selectedCareerPath);
    formData.append("language", selectedLanguage);
    formData.append("template_id", selectedTemplateId);
    formData.append("format", outputFormat);
    formData.append("engine", cvEngine);
    if (photo) {
      formData.append("photo", photo);
    }

    setError("");
    setDownloadUrl("");
    setGenerationResult(null);
    setIsLoading(true);
    dispatch(setProcessing(true));

    try {
      const response = await axiosInstance.post("/api/upload-cv/", formData);
      setDownloadUrl(response.data.url);
      setGenerationResult(response.data);
      dispatch(setGeneratedCV(response.data.url));
    } catch (err) {
      dispatch(setProcessing(false));
      if (err.response?.status === 403) {
        setTestsIncomplete(true);
      }
      setError(getApiErrorMessage(err, "Something went wrong while generating your CV."));
    } finally {
      setIsLoading(false);
    }
  };

  const cardClass = isDark
    ? "bg-slate-950 rounded-2xl"
    : "bg-slate-100 rounded-2xl";
  const mutedText = isDark ? "text-gray-400" : "text-slate-600";
  const labelClass = `block text-xs font-semibold uppercase tracking-wider mb-1.5 ${
    isDark ? "text-gray-400" : "text-slate-500"
  }`;
  const selectClass = `w-full appearance-none rounded-xl border px-4 pr-12 py-3 text-sm transition-colors focus:outline-none ${
    isDark
      ? "bg-slate-950 border-white/10 text-white focus:border-white/30"
      : "bg-slate-50 border-slate-200 text-slate-900 focus:border-slate-400"
  }`;

  return (
    <div className="max-w-4xl mx-auto -mt-0.5 space-y-6 sm:-mt-2.5">
      <div>
        <h1 className="text-3xl font-black tracking-tight">CV Maker</h1>
      </div>

      {testsIncomplete && (
        <div
          className={`flex flex-wrap items-center justify-between gap-3 rounded-2xl p-4 text-sm ${
            isDark
              ? "bg-amber-500/10 text-amber-300"
              : "bg-amber-50 text-amber-800"
          }`}
        >
          <span>Complete your 3 onboarding assessments to unlock CV creation.</span>
          <Link
            to="/onboarding"
            className="rounded-xl bg-red-600 hover:bg-red-500 px-4 py-1.5 text-xs font-semibold text-white transition"
          >
            Take Assessments
          </Link>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,65fr)_minmax(0,35fr)] gap-6 items-start">
        <div className="order-2 lg:order-2 space-y-3">
          <h2 className="text-xl font-bold">How It Works</h2>

          {/* How It Works Steps Card */}
          <div className={`p-6 sm:p-8 ${cardClass}`}>
            <ol className="space-y-5">
              {steps.map(({ title, description, icon: StepIcon }, index) => (
                <li key={title} className="flex items-start gap-4">
                  <div className="step-icon-pattern w-11 h-11 shrink-0 rounded-xl flex items-center justify-center">
                    <StepIcon
                      className={`w-5 h-5 ${isDark ? "text-white" : "text-slate-900"}`}
                      strokeWidth={2.2}
                    />
                  </div>
                  <div className="min-w-0 pt-0.5">
                    <h3 className="text-base font-bold mb-1">
                      {index + 1}. {title}
                    </h3>
                    <p className={`text-sm leading-relaxed ${mutedText}`}>{description}</p>
                  </div>
                </li>
              ))}
            </ol>
          </div>
        </div>

      {/* CV Upload Form Card */}
        <div className="order-1 lg:order-1 space-y-3">
          <h2 className="text-xl font-bold">Create Your Tailored CV</h2>
          <section className={`p-6 sm:p-8 ${cardClass}`}>

        <form className="space-y-5" onSubmit={handleUpload}>
          <fieldset className="space-y-2">
            <legend className={labelClass}>CV engine</legend>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div
                className={`rounded-xl p-4 text-left transition-colors ${
                  isDark ? "bg-white/[0.06]" : "bg-white"
                } ${cvEngine === "native" ? "ring-2 ring-red-500" : ""}`}
              >
                <span className="flex items-center gap-2 font-semibold">
                  <FileText className="h-4 w-4 text-red-500" />
                  Native
                  <span className="ml-auto rounded-full bg-emerald-500/10 px-2 py-1 text-[11px] font-semibold text-emerald-600">
                    Available
                  </span>
                </span>
                <span className={`mt-2 block text-sm leading-relaxed ${mutedText}`}>
                  Local CV reading and formatting. No AI service calls; DOCX and PDF are supported.
                </span>
              </div>

              <button
                type="button"
                disabled
                aria-disabled="true"
                title="Luna AI CV generation is inactive for now"
                className={`cursor-not-allowed rounded-xl p-4 text-left opacity-70 ${
                  isDark ? "bg-white/[0.04]" : "bg-slate-50"
                }`}
              >
                <span className="flex items-center gap-2 font-semibold">
                  <Sparkles className="h-4 w-4 text-violet-500" />
                  Luna AI
                  <span className="ml-auto rounded-full bg-slate-500/10 px-2 py-1 text-[11px] font-semibold text-slate-500">
                    Inactive
                  </span>
                </span>
                <span className={`mt-2 block text-sm leading-relaxed ${mutedText}`}>
                  Planned: create a tailored draft from saved account details and the selected career path and template.
                </span>
              </button>
            </div>
            <p className={`text-xs ${mutedText}`}>
              {isAuthenticated
                ? accountCvData
                  ? `Saved account data available: ${accountCvData.available_sections?.length || 0} of 7 sections. Luna AI is inactive, so no profile data is sent to an AI service.`
                  : "Luna AI is inactive for now. No profile data is sent to an AI service."
                : "Sign in to use saved account details with Luna AI when it becomes available. No AI service calls are made now."}
            </p>
          </fieldset>

          <div className="grid grid-cols-1 gap-4">
            <div>
              <label htmlFor="careerPath" className={labelClass}>
                Career Path
              </label>
              <div className="relative">
                <select
                  id="careerPath"
                  value={selectedCareerPath}
                  onChange={handleCareerPathChange}
                  required
                  className={selectClass}
                >
                  <option value="" disabled>
                    Select a Career Path
                  </option>
                  {careerPaths.map(({ job_title }) => (
                    <option key={job_title} value={job_title}>
                      {job_title}
                    </option>
                  ))}
                </select>
                <ChevronDown
                  className={`w-5 h-5 pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 ${
                    isDark ? "text-gray-300" : "text-slate-700"
                  }`}
                  strokeWidth={2.5}
                />
              </div>
            </div>

            <div>
              <label htmlFor="language" className={labelClass}>
                CV Language
              </label>
              <div className="relative">
                <select
                  id="language"
                  value={selectedLanguage}
                  onChange={(e) => setSelectedLanguage(e.target.value)}
                  required
                  className={selectClass}
                >
                  <option value="" disabled>
                    Select a Language
                  </option>
                  {languages.map((lang) => (
                    <option key={lang.language} value={lang.language}>
                      {lang.language_self_name}
                    </option>
                  ))}
                </select>
                <ChevronDown
                  className={`w-5 h-5 pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 ${
                    isDark ? "text-gray-300" : "text-slate-700"
                  }`}
                  strokeWidth={2.5}
                />
              </div>
              <p className={`mt-1.5 text-xs ${mutedText}`}>
                Your resume content stays in its original language; this changes section headings only.
              </p>
            </div>
          </div>

          <fieldset className="space-y-2">
            <legend className={labelClass}>Resume Template</legend>
            <p className={`text-xs ${mutedText}`}>Choose the visual layout for your generated resume.</p>
            <div role="group" aria-label="Resume templates" className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              {cvTemplates.map((template) => {
                const isSelected = selectedTemplateId === template.id;
                return (
                  <button
                    key={template.id}
                    type="button"
                    aria-pressed={isSelected}
                    onClick={() => {
                      setSelectedTemplateId(template.id);
                      localStorage.setItem("cvTemplateId", template.id);
                    }}
                    className={`rounded-xl border p-2 text-left transition-colors focus:outline-none focus:ring-2 focus:ring-red-500 ${
                      isSelected
                        ? "bg-red-500/[0.15]"
                        : isDark
                          ? "border-white/10 hover:border-white/25"
                          : "border-slate-200 hover:border-slate-400"
                    }`}
                  >
                    <TemplatePreview templateId={template.id} />
                    <span className={`mt-2 block text-xs font-semibold leading-snug ${isDark ? "text-white" : "text-slate-900"}`}>
                      {template.name}
                    </span>
                    {isSelected && <span className="mt-1 block text-xs font-semibold text-red-500">Selected</span>}
                    <span className={`mt-1 block text-[11px] leading-snug ${mutedText}`}>
                      {template.description}
                    </span>
                  </button>
                );
              })}
            </div>
          </fieldset>

          <div>
            <label htmlFor="outputFormat" className={labelClass}>
              Download format
            </label>
            <div className="relative">
              <select
                id="outputFormat"
                value={outputFormat}
                onChange={(event) => setOutputFormat(event.target.value)}
                className={selectClass}
              >
                <option value="docx">Word document (DOCX)</option>
                <option value="pdf">PDF document</option>
              </select>
              <ChevronDown
                className={`w-5 h-5 pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 ${
                  isDark ? "text-gray-300" : "text-slate-700"
                }`}
                strokeWidth={2.5}
              />
            </div>
          </div>

          <div>
            <label htmlFor="cvUpload" className={labelClass}>
              Upload CV
            </label>
            <label
              htmlFor="cvUpload"
              className={`mt-1 flex items-center justify-between gap-4 rounded-xl border border-dashed px-4 py-3.5 cursor-pointer transition ${
                isDark
                  ? "bg-red-500/[0.06] border-red-500/35 hover:border-red-500/60"
                  : "bg-red-50/70 border-red-300 hover:border-red-400"
              }`}
            >
              <div className="flex items-center gap-3 min-w-0">
                <Upload className={`w-5 h-5 shrink-0 ${isDark ? "text-red-400" : "text-red-500"}`} />
                <span className={`text-sm truncate ${file ? "" : mutedText}`}>
                  {file ? file.name : "Choose a PDF, DOC, or DOCX file..."}
                </span>
              </div>
              <span className="text-sm font-semibold px-4 py-2 rounded-lg shrink-0 bg-red-500 text-[#ffffff]">
                Browse
              </span>
            </label>
            <input
              type="file"
              id="cvUpload"
              accept=".pdf,.doc,.docx"
              onChange={handleFileChange}
              className="sr-only"
            />
          </div>

          {/* Optional CV Photo */}
          <div>
            <label htmlFor="cvPhotoUpload" className={labelClass}>
              CV Photo (Optional)
            </label>
            <div
              className={`mt-1 flex items-center justify-between gap-4 rounded-xl border border-dashed px-4 py-3.5 transition ${
                isDark
                  ? "bg-white/[0.02] border-white/15 hover:border-white/30"
                  : "bg-slate-50 border-slate-300 hover:border-slate-400"
              }`}
            >
              <label
                htmlFor="cvPhotoUpload"
                className="flex items-center gap-3 min-w-0 flex-1 cursor-pointer"
              >
                {photoPreview ? (
                  <img
                    src={photoPreview}
                    alt="Selected CV headshot"
                    className="w-8 h-8 rounded-lg object-cover shrink-0"
                  />
                ) : (
                  <ImagePlus className={`w-5 h-5 shrink-0 ${mutedText}`} />
                )}
                <span className={`text-sm truncate ${photo ? "" : mutedText}`}>
                  {photo ? photo.name : "Add a photo (PNG or JPG)"}
                </span>
              </label>

              {photo ? (
                <button
                  type="button"
                  onClick={handleRemovePhoto}
                  aria-label="Remove CV photo"
                  className={`inline-flex items-center gap-1.5 text-sm font-semibold px-4 py-2 rounded-lg transition shrink-0 ${
                    isDark
                      ? "bg-white/10 text-gray-200 hover:bg-white/15"
                      : "bg-slate-200 text-slate-800 hover:bg-slate-300"
                  }`}
                >
                  <X className="w-4 h-4" />
                  Remove
                </button>
              ) : (
                <label
                  htmlFor="cvPhotoUpload"
                  className={`cursor-pointer text-sm font-semibold px-4 py-2 rounded-lg shrink-0 ${
                    isDark ? "bg-white/10 text-[#ffffff]" : "bg-[#0f172a] text-[#ffffff]"
                  }`}
                >
                  Upload
                </label>
              )}
            </div>
            <input
              type="file"
              id="cvPhotoUpload"
              accept=".png,.jpg,.jpeg,image/png,image/jpeg"
              onChange={handlePhotoChange}
              className="sr-only"
            />
          </div>

          <DashboardDialog notice={error ? { type: "error", title: "CV maker", text: error } : null} onClose={() => setError("")} />

          <AnimatePresence>
            {previewResult && (
              <motion.div
                key="cv-preview-result"
                initial={{ opacity: 0, y: -12 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -12 }}
                transition={{ duration: 0.2, ease: "easeOut" }}
                className={`rounded-2xl p-5 sm:p-6 space-y-3 ${
                  isDark
                    ? "bg-emerald-500/10"
                    : "bg-emerald-50"
                }`}
              >
                <div className="flex items-center gap-3 text-base font-bold text-emerald-500">
                  <CheckCircle2 className="w-6 h-6 shrink-0" />
                  <span>{previewResult.message}</span>
                </div>
                <div className={`flex flex-wrap gap-5 text-sm ${mutedText}`}>
                  <span>Words: <strong>{previewResult.word_count}</strong></span>
                  <span>Characters: <strong>{previewResult.char_count}</strong></span>
                  <span>LinkedIn detected: <strong>{previewResult.has_linkedin ? "Yes" : "No"}</strong></span>
                  <span>GitHub detected: <strong>{previewResult.has_github ? "Yes" : "No"}</strong></span>
                </div>
                {previewResult.sections_found?.length > 0 && (
                  <p className={`text-sm ${mutedText}`}>
                    Sections found: <strong>{previewResult.sections_found.join(", ")}</strong>
                  </p>
                )}
                {previewResult.cv?.personal?.full_name && (
                  <p className={`text-sm ${mutedText}`}>
                    Name read from file: <strong>{previewResult.cv.personal.full_name}</strong>
                  </p>
                )}
                {previewResult.improvements?.length > 0 && (
                  <div className={`rounded-xl p-4 ${isDark ? "bg-slate-950/70" : "bg-white"}`}>
                    <h3 className={`text-sm font-bold mb-2 ${isDark ? "text-white" : "text-slate-900"}`}>
                      Suggested improvements
                    </h3>
                    <ul className={`list-disc pl-5 space-y-1 text-sm ${mutedText}`}>
                      {previewResult.improvements.map((suggestion) => (
                        <li key={suggestion}>{suggestion}</li>
                      ))}
                    </ul>
                  </div>
                )}
              </motion.div>
            )}
          </AnimatePresence>

          <AnimatePresence>
            {downloadUrl && (
              <motion.div
                key="cv-download-url"
                initial={{ opacity: 0, y: -12 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -12 }}
                transition={{ duration: 0.2, ease: "easeOut" }}
                className={`flex flex-col items-stretch gap-4 rounded-2xl p-5 sm:p-6 ${
                  isDark
                    ? "bg-emerald-500/10"
                    : "bg-emerald-50"
                }`}
              >
                <div className="flex items-center gap-3 text-base font-bold text-emerald-500">
                  <CheckCircle2 className="w-6 h-6 shrink-0" />
                  <span>Your locally built {String(generationResult?.format || outputFormat).toUpperCase()} CV is ready.</span>
                </div>
                {generationResult?.sections_found?.length > 0 && (
                  <p className={`text-sm ${mutedText}`}>
                    Sections included: <strong>{generationResult.sections_found.join(", ")}</strong>
                  </p>
                )}
                <a
                  href={downloadUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  download
                  className="inline-flex self-start items-center gap-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 px-5 py-3 text-sm font-semibold text-white transition shrink-0"
                >
                  <Download className="w-4 h-4" />
                  Download {String(generationResult?.format || outputFormat).toUpperCase()}
                </a>
                {generationResult?.improvements?.length > 0 && (
                  <div className={`w-full rounded-xl p-4 ${isDark ? "bg-slate-950/70" : "bg-white"}`}>
                    <h3 className={`text-sm font-bold mb-2 ${isDark ? "text-white" : "text-slate-900"}`}>
                      Suggested improvements
                    </h3>
                    <ul className={`list-disc pl-5 space-y-1 text-sm ${mutedText}`}>
                      {generationResult.improvements.map((suggestion) => (
                        <li key={suggestion}>{suggestion}</li>
                      ))}
                    </ul>
                  </div>
                )}
              </motion.div>
            )}
          </AnimatePresence>

          <div className="pt-2 flex justify-center">
            <button
              type="submit"
              disabled={isLoading}
              className="hero-cta-primary w-full sm:w-auto sm:min-w-[340px] sm:px-10 rounded-xl px-6 py-3.5 text-white text-base font-semibold disabled:cursor-not-allowed"
            >
              <span>
                {isLoading
                  ? isAuthenticated
                    ? "Building your CV..."
                    : "Checking your CV..."
                  : isAuthenticated
                    ? "Create My CV"
                    : "Check CV Readiness (Preview)"}
              </span>
            </button>
          </div>

          {isAuthenticated && isLoading && (
            <p className={`text-sm flex items-center justify-center gap-2 ${mutedText}`} aria-live="polite">
              <span
                className={`animate-spin rounded-full h-4 w-4 border-2 border-t-transparent ${
                  isDark ? "border-white" : "border-slate-900"
                }`}
              />
              Reading and formatting your CV locally...
            </p>
          )}
        </form>
          </section>
        </div>
      </div>
    </div>
  );
};

export default MakeCv;
