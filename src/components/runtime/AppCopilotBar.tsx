import { useState, useRef, useEffect } from 'react';
import {
  AlertTriangle,
  Camera,
  Check,
  Cloud,
  Cpu,
  Globe,
  Loader2,
  Mic,
  MicOff,
  Send,
  Sparkles,
  Volume2,
  VolumeX,
  WifiOff,
  X,
} from 'lucide-react';
import type { AppRecord, CreateSpaceAppSpec } from '../../types/appSpec';
import {
  COPILOT_LANGUAGES,
  type CopilotProposal,
} from '../../types/copilotSpec';
import type { AppInferenceMode, AppInferenceSource } from '../../types';
import { proposeCopilotAction } from '../../lib/copilotService';
import {
  isSpeechRecognitionSupported,
  speakCopilotReply,
  startVoiceRecognition,
  stopCopilotSpeech,
} from '../../lib/voiceService';
import { CameraCaptureModal } from './CameraCaptureModal';
import './AppCopilotBar.css';

interface AppCopilotBarProps {
  spec: CreateSpaceAppSpec;
  records: AppRecord[];
  metricValues: Record<string, number>;
  isOffline: boolean;
  onConfirmAddRecord: (
    entityId: string,
    data: Record<string, string | number | boolean>
  ) => Promise<void> | void;
}

export function AppCopilotBar({
  spec,
  records,
  metricValues,
  isOffline,
  onConfirmAddRecord,
}: AppCopilotBarProps) {
  const [input, setInput] = useState('');
  const [selectedLangCode, setSelectedLangCode] = useState('en-US');
  const [autoSpeak, setAutoSpeak] = useState(true);
  const [inferenceMode, setInferenceMode] =
    useState<AppInferenceMode>('prefer_on_device');
  const [cloudConsent, setCloudConsent] = useState(true);

  const [isListening, setIsListening] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [showCameraModal, setShowCameraModal] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [proposal, setProposal] = useState<CopilotProposal | null>(null);
  const [actualSource, setActualSource] =
    useState<AppInferenceSource>('on_device');
  const [draftData, setDraftData] = useState<
    Record<string, string | number | boolean>
  >({});

  const stopVoiceRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    return () => {
      stopVoiceRef.current?.();
      stopCopilotSpeech();
    };
  }, []);

  const selectedLanguageLabel =
    COPILOT_LANGUAGES.find((l) => l.code === selectedLangCode)?.label ??
    'English';

  async function runCopilot(
    messageText: string,
    imagePayload?: {
      base64: string;
      mimeType: 'image/jpeg' | 'image/png' | 'image/webp';
    }
  ) {
    if (!messageText.trim() && !imagePayload) return;

    setError(null);
    setIsProcessing(true);
    setProposal(null);

    try {
      const res = await proposeCopilotAction({
        spec,
        records,
        metricValues,
        userMessage: messageText,
        imageBase64: imagePayload?.base64,
        imageMimeType: imagePayload?.mimeType,
        language: selectedLanguageLabel,
        inferenceMode,
        allowCloudFallback: cloudConsent,
      });

      setProposal(res.proposal);
      setActualSource(res.actualSource);
      if (res.proposal.action === 'add_record') {
        setDraftData({ ...res.proposal.proposedData });
      }
      if (autoSpeak && res.proposal.spokenReply) {
        speakCopilotReply(res.proposal.spokenReply, selectedLangCode);
      }
      setInput('');
    } catch (err: unknown) {
      setError(
        err instanceof Error ? err.message : 'Copilot could not process request.'
      );
    } finally {
      setIsProcessing(false);
    }
  }

  function handleToggleMic() {
    if (isListening) {
      stopVoiceRef.current?.();
      setIsListening(false);
      return;
    }

    setError(null);
    setIsListening(true);
    stopVoiceRef.current = startVoiceRecognition(selectedLangCode, {
      onTranscript: (transcript) => {
        setInput(transcript);
        runCopilot(transcript);
      },
      onError: (msg) => setError(msg),
      onEnd: () => setIsListening(false),
    });
  }

  async function handleConfirmSave() {
    if (!proposal || proposal.action !== 'add_record') return;
    await onConfirmAddRecord(proposal.entityId, draftData);
    if (autoSpeak) {
      speakCopilotReply('Record saved locally.', selectedLangCode);
    }
    setProposal(null);
    setDraftData({});
  }

  const targetEntity =
    proposal?.action === 'add_record'
      ? spec.entities.find((e) => e.id === proposal.entityId) ?? spec.entities[0]
      : undefined;

  return (
    <section className="cs-copilot-glass" aria-label="VoxLearn Copilot">
      <div className="cs-copilot-top">
        <div className="cs-copilot-brand">
          <Sparkles size={15} className="cs-inline-icon" />
          <strong>App Copilot</strong>
          <span className="cs-copilot-sub">Voice · Camera · Natural Language</span>
        </div>

        <div className="cs-copilot-settings">
          <label className="cs-copilot-lang" title="Copilot language">
            <Globe size={13} />
            <select
              value={selectedLangCode}
              onChange={(e) => setSelectedLangCode(e.target.value)}
              aria-label="Copilot language"
            >
              {COPILOT_LANGUAGES.map((l) => (
                <option key={l.code} value={l.code}>
                  {l.label}
                </option>
              ))}
            </select>
          </label>

          <button
            type="button"
            className={`cs-mini-pill ${autoSpeak ? 'active' : ''}`}
            onClick={() => {
              if (autoSpeak) stopCopilotSpeech();
              setAutoSpeak(!autoSpeak);
            }}
            title={autoSpeak ? 'Spoken replies on' : 'Spoken replies muted'}
          >
            {autoSpeak ? <Volume2 size={13} /> : <VolumeX size={13} />}
            <span>{autoSpeak ? 'Voice On' : 'Muted'}</span>
          </button>

          <select
            className="cs-mini-select"
            value={inferenceMode}
            onChange={(e) =>
              setInferenceMode(e.target.value as AppInferenceMode)
            }
            aria-label="Copilot inference mode"
          >
            <option value="prefer_on_device">Smart Hybrid</option>
            <option value="only_on_device">Private Local</option>
          </select>

          {inferenceMode === 'prefer_on_device' && (
            <label className="cs-mini-consent">
              <input
                type="checkbox"
                checked={cloudConsent}
                onChange={(e) => setCloudConsent(e.target.checked)}
              />
              <span>Cloud Consent</span>
            </label>
          )}
        </div>
      </div>

      {/* Main Command Input Bar */}
      <div className="cs-copilot-input-row">
        <button
          type="button"
          className={`cs-copilot-tool-btn ${isListening ? 'listening' : ''}`}
          onClick={handleToggleMic}
          disabled={isProcessing || !isSpeechRecognitionSupported()}
          title={
            isSpeechRecognitionSupported()
              ? isListening
                ? 'Stop listening'
                : 'Speak command'
              : 'Speech recognition unsupported in this browser'
          }
          aria-label={isListening ? 'Stop voice input' : 'Start voice input'}
        >
          {isListening ? <MicOff size={16} /> : <Mic size={16} />}
        </button>

        <button
          type="button"
          className="cs-copilot-tool-btn"
          onClick={() => setShowCameraModal(true)}
          disabled={isProcessing || isOffline}
          title={
            isOffline
              ? 'Camera AI requires internet; manual forms still work offline'
              : 'Capture product label, receipt, or note'
          }
          aria-label="Open visual AI camera capture"
        >
          <Camera size={16} />
        </button>

        <input
          type="text"
          className="cs-copilot-text"
          value={input}
          disabled={isProcessing}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') runCopilot(input);
          }}
          placeholder={
            isOffline
              ? 'Offline mode: manual add, edit, search & calculations remain active...'
              : 'Say or type: "Add 20 units..." or "How much total is recorded?"'
          }
          aria-label="Copilot command input"
        />

        <button
          type="button"
          className="btn btn-primary btn-sm cs-copilot-send"
          disabled={isProcessing || !input.trim() || isOffline}
          onClick={() => runCopilot(input)}
        >
          {isProcessing ? (
            <Loader2 size={15} className="cs-spin" />
          ) : (
            <Send size={15} />
          )}
          <span>{isProcessing ? 'Thinking...' : 'Ask'}</span>
        </button>
      </div>

      {isOffline && (
        <div className="cs-copilot-offline-note">
          <WifiOff size={13} />
          <span>
            Internet disconnected — all saved records, calculations, and offline
            speech continue working locally.
          </span>
        </div>
      )}

      {error && (
        <div className="cs-error-banner" role="alert">
          <AlertTriangle size={15} />
          <span>{error}</span>
        </div>
      )}

      {/* Proposal Confirmation Card (User Must Confirm Before Saving) */}
      {proposal && (
        <div className="cs-proposal-card" role="region" aria-label="Copilot Proposal">
          <div className="cs-proposal-header">
            <span
              className={`cs-source-pill ${
                actualSource === 'on_device' ? 'local' : 'cloud'
              }`}
            >
              {actualSource === 'on_device' ? (
                <>
                  <Cpu size={12} /> ON_DEVICE
                </>
              ) : (
                <>
                  <Cloud size={12} /> IN_CLOUD
                </>
              )}
            </span>

            <div className="cs-proposal-actions-top">
              <button
                type="button"
                className="cs-mini-pill"
                onClick={() =>
                  speakCopilotReply(proposal.spokenReply, selectedLangCode)
                }
                title="Speak response"
              >
                <Volume2 size={12} /> Speak
              </button>
              <button
                type="button"
                className="cs-modal-close"
                onClick={() => setProposal(null)}
                aria-label="Dismiss proposal"
              >
                <X size={15} />
              </button>
            </div>
          </div>

          {proposal.action === 'add_record' && targetEntity && (
            <div className="cs-proposal-body">
              <p className="cs-proposal-summary">
                <strong>Proposed {targetEntity.label}:</strong> {proposal.summary}
              </p>

              <div className="cs-proposal-fields">
                {targetEntity.fields.map((f) => {
                  const val = draftData[f.key];
                  return (
                    <label key={f.key} className="cs-proposal-field">
                      <span>{f.label}</span>
                      {f.type === 'boolean' ? (
                        <input
                          type="checkbox"
                          checked={Boolean(val)}
                          onChange={(e) =>
                            setDraftData((p) => ({
                              ...p,
                              [f.key]: e.target.checked,
                            }))
                          }
                        />
                      ) : f.type === 'select' && f.options ? (
                        <select
                          className="cs-inline-input"
                          value={String(val ?? '')}
                          onChange={(e) =>
                            setDraftData((p) => ({
                              ...p,
                              [f.key]: e.target.value,
                            }))
                          }
                        >
                          {f.options.map((opt) => (
                            <option key={opt} value={opt}>
                              {opt}
                            </option>
                          ))}
                        </select>
                      ) : (
                        <input
                          className="cs-inline-input"
                          type={
                            f.type === 'number'
                              ? 'number'
                              : f.type === 'date'
                                ? 'date'
                                : 'text'
                          }
                          value={String(val ?? '')}
                          onChange={(e) =>
                            setDraftData((p) => ({
                              ...p,
                              [f.key]:
                                f.type === 'number'
                                  ? Number(e.target.value)
                                  : e.target.value,
                            }))
                          }
                        />
                      )}
                    </label>
                  );
                })}
              </div>

              <div className="cs-proposal-confirm-row">
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() => setProposal(null)}
                >
                  Discard
                </button>
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  onClick={handleConfirmSave}
                >
                  <Check size={14} />
                  <span>Confirm & Save Locally</span>
                </button>
              </div>
            </div>
          )}

          {proposal.action === 'answer_query' && (
            <div className="cs-proposal-body">
              <p className="cs-proposal-answer">{proposal.answerText}</p>
            </div>
          )}

          {proposal.action === 'clarify' && (
            <div className="cs-proposal-body">
              <p className="cs-proposal-answer">{proposal.question}</p>
            </div>
          )}
        </div>
      )}

      {showCameraModal && (
        <CameraCaptureModal
          onClose={() => setShowCameraModal(false)}
          onCapture={({ base64, mimeType, note }) => {
            setShowCameraModal(false);
            runCopilot(note, { base64, mimeType });
          }}
        />
      )}
    </section>
  );
}

