import React, { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import { useDispatch, useSelector } from "react-redux";
import { AnimatePresence, motion } from "framer-motion";
import {
  Compass,
  Upload,
  Download,
  CheckCircle2,
  FileText,
  ImagePlus,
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
    title: "Choose career path",
    description: "Pick the role for this resume.",
    icon: Compass,
  },
  {
    title: "Upload your CV",
    description: "Add a PDF, DOC, or DOCX file.",
    icon: Upload,
  },
  {
    title: "Local CV review",
    description: "See sections you can strengthen.",
    icon: CheckCircle2,
  },
  {
    title: "Download and apply",
    description: "Download a formatted DOCX or PDF.",
    icon: Download,
  },
];

const DEFAULT_CV_TEMPLATES = [
  { id: "modern", name: "Modern" },
  { id: "compact", name: "Compact" },
  { id: "centered", name: "Centered" },
  { id: "developer", name: "Developer" },
  { id: "classic", name: "Classic" },
];

const templateLabel = (template) => template.name.split(" ")[0];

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
  const [outputFormat, setOutputFormat] = useState("pdf");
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

  const handleCareerPathChange = (value) => {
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
    return;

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
  const labelClass = `block text-xs font-semibold mb-1.5 ${
    isDark ? "text-gray-400" : "text-slate-500"
  }`;
  const choiceClass = (active) =>
    `cv-choice rounded-full px-3.5 py-1.5 text-sm font-semibold transition-colors ${
      active
        ? "bg-red-500 text-white"
        : isDark
          ? "bg-transparent text-gray-200 hover:bg-white/10"
          : "bg-white text-slate-800 hover:bg-slate-50"
    }`;
  const uploadButtonClass = `cv-choice inline-flex cursor-pointer items-center gap-2 rounded-full px-3.5 py-1.5 text-sm font-semibold ${
    isDark ? "bg-white/10 text-gray-200" : "bg-slate-200 text-slate-800"
  }`;

  return (
    <div className="max-w-6xl mx-auto space-y-6">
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

      <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,65fr)_minmax(0,35fr)] gap-12 items-start">
        <div className="order-2 lg:order-2">
          <div className="dashboard-side-panel p-6 sm:p-8 rounded-2xl">
            <h2 className="text-xl font-bold mb-5">How it works</h2>
            <ol className="space-y-5">
              {steps.map(({ title, description, icon: StepIcon }, index) => (
                <li key={title} className="flex flex-col items-stretch gap-3">
                  <div className="step-icon-pattern w-11 h-11 shrink-0 rounded-xl flex items-center justify-center">
                    <StepIcon
                      className={`w-5 h-5 ${isDark ? "text-white" : "text-slate-900"}`}
                      strokeWidth={2.2}
                    />
                  </div>
                  <div className="w-full min-w-0">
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
        <div className="order-1 lg:order-1">
          <section>
          <h2 className="text-xl font-bold mb-4">Create your tailored CV</h2>

        <form className="flex flex-col gap-12" onSubmit={handleUpload}>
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
                  Reads and formats your CV on this device.
                </span>
              </div>

              <button
                type="button"
                disabled
                aria-disabled="true"
                title="Luna AI CV generation is inactive for now"
                className={`flex h-full cursor-not-allowed flex-col items-stretch justify-start rounded-xl p-4 text-left opacity-70 ${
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
                  Drafts a CV from your saved details.
                </span>
              </button>
            </div>
            {isAuthenticated && (
              <p className={`text-xs ${mutedText}`}>
                {accountCvData
                  ? `Saved account data available: ${accountCvData.available_sections?.length || 0} of 7 sections. Luna AI is inactive, so no profile data is sent to an AI service.`
                  : "Luna AI is inactive for now. No profile data is sent to an AI service."}
              </p>
            )}
          </fieldset>

          <fieldset className="space-y-2">
            <legend className={labelClass}>Career path</legend>
            <div role="group" aria-label="Career path" className="flex flex-wrap gap-2">
              {careerPaths.map(({ job_title }) => (
                <button
                  key={job_title}
                  type="button"
                  aria-pressed={selectedCareerPath === job_title}
                  onClick={() => handleCareerPathChange(job_title)}
                  className={choiceClass(selectedCareerPath === job_title)}
                >
                  {job_title}
                </button>
              ))}
            </div>
          </fieldset>

          <fieldset className="space-y-2">
            <legend className={labelClass}>CV language</legend>
            <div role="group" aria-label="CV language" className="flex flex-wrap gap-2">
              {languages.map((lang) => (
                <button
                  key={lang.language}
                  type="button"
                  aria-pressed={selectedLanguage === lang.language}
                  onClick={() => setSelectedLanguage(lang.language)}
                  className={choiceClass(selectedLanguage === lang.language)}
                >
                  {lang.language_self_name}
                </button>
              ))}
            </div>
          </fieldset>

          <fieldset className="space-y-2">
            <legend className={labelClass}>Template</legend>
            <div role="group" aria-label="Resume templates" className="flex flex-wrap gap-2">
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
                    className={choiceClass(isSelected)}
                  >
                    {templateLabel(template)}
                  </button>
                );
              })}
            </div>
          </fieldset>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-8">
            <div>
              <label htmlFor="cvUpload" className={labelClass}>
                Your CV (PDF, DOC, DOCX only)
              </label>
              <label htmlFor="cvUpload" className={`${uploadButtonClass} pointer-events-none opacity-50`}>
                <Upload className="w-4 h-4" aria-hidden="true" />
                Upload
              </label>
              {file && <p className={`mt-2 truncate text-sm ${mutedText}`}>{file.name}</p>}
              <input
                type="file"
                id="cvUpload"
                accept=".pdf,.doc,.docx"
                onChange={handleFileChange}
                disabled
                className="sr-only"
              />
            </div>

            <div>
              <label htmlFor="cvPhotoUpload" className={labelClass}>
                Your photo (optional)
              </label>
              <div className="flex items-center gap-2">
                <label htmlFor="cvPhotoUpload" className={`${uploadButtonClass} pointer-events-none opacity-50`}>
                  <ImagePlus className="w-4 h-4" aria-hidden="true" />
                  Upload
                </label>
                {photo && (
                  <button
                    type="button"
                    onClick={handleRemovePhoto}
                    aria-label="Remove CV photo"
                    className={`inline-flex items-center text-sm font-semibold ${mutedText}`}
                  >
                    <X className="w-4 h-4" />
                  </button>
                )}
              </div>
              {photo && <p className={`mt-2 truncate text-sm ${mutedText}`}>{photo.name}</p>}
              <input
                type="file"
                id="cvPhotoUpload"
                accept=".png,.jpg,.jpeg,image/png,image/jpeg"
                onChange={handlePhotoChange}
                disabled
                className="sr-only"
              />
            </div>
          </div>

          <fieldset className="space-y-2">
            <legend className={labelClass}>Download format</legend>
            <div role="group" aria-label="Download format" className="flex flex-wrap gap-2">
              {[
                ["pdf", "PDF"],
                ["docx", "Word (DOCX)"],
              ].map(([value, label]) => (
                <button
                  key={value}
                  type="button"
                  aria-pressed={outputFormat === value}
                  onClick={() => setOutputFormat(value)}
                  className={choiceClass(outputFormat === value)}
                >
                  {label}
                </button>
              ))}
            </div>
          </fieldset>

          <DashboardDialog notice={error ? { type: "error", title: "CV maker", text: error } : null} onClose={() => setError("")} />

          <AnimatePresence>
            {previewResult && (
              <motion.div
                key="cv-preview-result"
                initial={{ opacity: 0, y: -12 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -12 }}
                transition={{ duration: 0.2, ease: "easeOut" }}
                className={`rounded-2xl p-5 sm:p-6 space-y-4 ${
                  isDark
                    ? "bg-emerald-500/10"
                    : "bg-emerald-50"
                }`}
              >
                <div className="flex items-center gap-3 text-base font-bold text-emerald-500">
                  <CheckCircle2 className="w-6 h-6 shrink-0" />
                  <h3>CV preview</h3>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {[
                    ["Words", previewResult.word_count],
                    ["Characters", previewResult.char_count],
                    ["LinkedIn", previewResult.has_linkedin ? "Yes" : "No"],
                    ["GitHub", previewResult.has_github ? "Yes" : "No"],
                  ].map(([label, value]) => (
                    <div key={label} className={`rounded-xl px-3 py-2.5 ${isDark ? "bg-slate-950/70" : "bg-white"}`}>
                      <p className={`text-[11px] font-semibold ${mutedText}`}>{label}</p>
                      <p className="mt-1 text-sm font-bold">{value}</p>
                    </div>
                  ))}
                </div>
                {previewResult.sections_found?.length > 0 && (
                  <div className={`rounded-xl px-3 py-2.5 ${isDark ? "bg-slate-950/70" : "bg-white"}`}>
                    <p className={`text-[11px] font-semibold ${mutedText}`}>Sections</p>
                    <p className="mt-1 text-sm font-semibold">{previewResult.sections_found.join(", ")}</p>
                  </div>
                )}
                {previewResult.cv?.personal?.full_name && (
                  <div className={`rounded-xl px-3 py-2.5 ${isDark ? "bg-slate-950/70" : "bg-white"}`}>
                    <p className={`text-[11px] font-semibold ${mutedText}`}>Name</p>
                    <p className="mt-1 text-sm font-semibold">{previewResult.cv.personal.full_name}</p>
                  </div>
                )}
                {previewResult.improvements?.length > 0 && (
                  <div className={`rounded-xl p-4 ${isDark ? "bg-slate-950/70" : "bg-white"}`}>
                    <h3 className={`text-[11px] font-semibold mb-2 ${mutedText}`}>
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

          <fieldset className="space-y-2">
            <legend className={labelClass}>Readiness preview</legend>
            <div className="flex justify-start">
              <button
                type="submit"
                disabled
                className="hero-cta-primary shrink-0 rounded-full px-10 py-4 text-lg font-semibold text-white disabled:cursor-not-allowed"
              >
                <span>
                  {isLoading
                    ? isAuthenticated
                      ? "Building your CV..."
                      : "Checking your CV..."
                    : isAuthenticated
                      ? "Create My CV"
                      : "Check CV"}
                </span>
              </button>
            </div>
          </fieldset>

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
