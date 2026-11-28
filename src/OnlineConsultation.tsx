
import { useState, type FormEvent } from "react";
import {
  ArrowLeft,
  CalendarDays,
  CheckCircle2,
  Clock3,
  Info,
  ShieldCheck,
  Stethoscope,
  Video,
} from "lucide-react";
import "./OnlineConsultation.css";

type ConsultationMode = "scheduled" | "instant";

interface OnlineConsultationProps {
  onBack: () => void;
}

interface RequestResponse {
  success: boolean;
  message: string;
  requestId?: string;
}

function OnlineConsultation({ onBack }: OnlineConsultationProps) {
  const [mode, setMode] = useState<ConsultationMode>("scheduled");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const [requestId, setRequestId] = useState("");

  const [timeHour, setTimeHour] = useState("09");
  const [timeMinute, setTimeMinute] = useState("00");
  const [timePeriod, setTimePeriod] = useState<"AM" | "PM">("AM");

  const today = new Date();

  const minimumDate = [
    today.getFullYear(),
    String(today.getMonth() + 1).padStart(2, "0"),
    String(today.getDate()).padStart(2, "0"),
  ].join("-");

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    if (isSubmitting || requestId) return;

    setIsSubmitting(true);
    setErrorMessage("");

    const form = event.currentTarget;
    const formData = new FormData(form);

    // Convert the selected 12-hour time to 24-hour format.
    const selectedTime =
      mode === "scheduled"
        ? (() => {
            let hour = Number(timeHour);

            if (timePeriod === "AM" && hour === 12) {
              hour = 0;
            }

            if (timePeriod === "PM" && hour !== 12) {
              hour += 12;
            }

            return `${String(hour).padStart(2, "0")}:${timeMinute}`;
          })()
        : undefined;

    const requestData = {
      fullName: formData.get("fullName"),
      email: formData.get("email"),
      phone: formData.get("phone"),
      mode,
      preferredDate:
        mode === "scheduled"
          ? formData.get("preferredDate")
          : undefined,
      preferredTime: selectedTime,
    };

    try {
      const response = await fetch(
        "/.netlify/functions/consultation-request",
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify(requestData),
        }
      );

      const result: RequestResponse = await response.json();

      if (!response.ok || !result.success || !result.requestId) {
        throw new Error(
          result.message || "Unable to submit your consultation request."
        );
      }

      setRequestId(result.requestId);
    } catch (error) {
      setErrorMessage(
        error instanceof Error
          ? error.message
          : "Something went wrong. Please try again."
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <section className="consultation-page" id="online-consultation">
      <div className="consultation-container">
        <button className="consultation-back" onClick={onBack}>
          <ArrowLeft size={17} /> Back to Homepage
        </button>

        <div className="consultation-heading">
          <span className="section-label">ONLINE HEALTHCARE</span>
          <h1>
            Online <span>Consultation</span>
          </h1>
          <p>
            Receive professional medical attention from the comfort
            of your home through a secure online consultation.
          </p>
        </div>

        <div className="consultation-layout">
          <div className="consultation-form-card">
            {requestId ? (
              <div className="consultation-success" role="status">
                <CheckCircle2 size={48} />
                <h2>Request Submitted Successfully!</h2>
                <p>
                  Zenith Medical Centre has received your consultation
                  request. Your appointment is not yet confirmed.
                </p>

                <div className="consultation-reference">
                  <span>Your Request Reference</span>
                  <strong>{requestId}</strong>
                </div>

                <p>
                  Please keep this reference for your records.
                  The hospital will review your request and provide
                  further payment and appointment instructions.
                </p>

                <button
                  type="button"
                  className="consultation-submit"
                  onClick={onBack}
                >
                  Back to Homepage
                </button>
              </div>
            ) : (
              <>
                <h2>Request a Consultation</h2>
                <p className="consultation-subtitle">
                  Provide your details to get started.
                </p>

                <form onSubmit={handleSubmit}>
                  <label className="consultation-label">
                    Consultation Type
                  </label>

                  <div className="consultation-options">
                    <button
                      type="button"
                      className={`consultation-option ${
                        mode === "scheduled" ? "selected" : ""
                      }`}
                      onClick={() => setMode("scheduled")}
                      disabled={isSubmitting}
                    >
                      <CalendarDays size={23} />
                      <strong>Scheduled</strong>
                      <small>Choose your preferred date and time.</small>
                    </button>

                    <button
                      type="button"
                      className={`consultation-option ${
                        mode === "instant" ? "selected" : ""
                      }`}
                      onClick={() => setMode("instant")}
                      disabled={isSubmitting}
                    >
                      <Video size={23} />
                      <strong>Instant</strong>
                      <small>
                        Request a consultation as soon as possible.
                      </small>
                    </button>
                  </div>

                  <div className="consultation-fields">
                    <div className="consultation-field">
                      <label htmlFor="patient-name">Full Name *</label>
                      <input
                        id="patient-name"
                        name="fullName"
                        type="text"
                        placeholder="Enter your full name"
                        autoComplete="name"
                        maxLength={100}
                        required
                        disabled={isSubmitting}
                      />
                    </div>

                    <div className="consultation-field">
                      <label htmlFor="patient-email">Email Address *</label>
                      <input
                        id="patient-email"
                        name="email"
                        type="email"
                        placeholder="Enter your email address"
                        autoComplete="email"
                        maxLength={254}
                        required
                        disabled={isSubmitting}
                      />
                    </div>

                    <div className="consultation-field">
                      <label htmlFor="patient-phone">Phone Number *</label>
                      <input
                        id="patient-phone"
                        name="phone"
                        type="tel"
                        placeholder="Enter your phone number"
                        autoComplete="tel"
                        required
                        disabled={isSubmitting}
                      />
                    </div>

                    {mode === "scheduled" && (
                      <>
                        <div className="consultation-field">
                          <label htmlFor="preferred-date">
                            Preferred Date *
                          </label>
                          <input
                            id="preferred-date"
                            name="preferredDate"
                            type="date"
                            min={minimumDate}
                            required
                            disabled={isSubmitting}
                          />
                        </div>

                        <div className="consultation-field">
                          <label>Preferred Time *</label>

                          <div className="consultation-time-select">
                            <select
                              value={timeHour}
                              onChange={(e) =>
                                setTimeHour(e.target.value)
                              }
                              required
                              disabled={isSubmitting}
                              aria-label="Hour"
                            >
                              {Array.from({ length: 12 }, (_, i) => {
                                const hour = String(i + 1).padStart(2, "0");
                                return (
                                  <option key={hour} value={hour}>
                                    {hour}
                                  </option>
                                );
                              })}
                            </select>

                            <select
                              value={timeMinute}
                              onChange={(e) =>
                                setTimeMinute(e.target.value)
                              }
                              required
                              disabled={isSubmitting}
                              aria-label="Minute"
                            >
                              {Array.from({ length: 60 }, (_, i) => {
                                const minute = String(i).padStart(2, "0");
                                return (
                                  <option key={minute} value={minute}>
                                    {minute}
                                  </option>
                                );
                              })}
                            </select>

                            <select
                              value={timePeriod}
                              onChange={(e) =>
                                setTimePeriod(e.target.value as "AM" | "PM")
                              }
                              required
                              disabled={isSubmitting}
                              aria-label="AM or PM"
                            >
                              <option value="AM">AM</option>
                              <option value="PM">PM</option>
                            </select>
                          </div>
                        </div>
                      </>
                    )}
                  </div>

                  <div className="consultation-notice">
                    <Info size={19} />
                    <p>
                      Your preferred date and time are requests only.
                      The hospital must review and approve your request
                      before an appointment is confirmed.
                    </p>
                  </div>

                  {errorMessage && (
                    <div className="consultation-error" role="alert">
                      {errorMessage}
                    </div>
                  )}

                  <button
                    type="submit"
                    className="consultation-submit"
                    disabled={isSubmitting}
                  >
                    {isSubmitting
                      ? "Submitting Request..."
                      : "Request Consultation"}
                  </button>

                  <p className="consultation-integration-note">
                    Submitting this request does not confirm an appointment.
                    Payment instructions will follow after hospital review.
                  </p>
                </form>
              </>
            )}
          </div>

          <aside className="consultation-sidebar">
            <div className="consultation-side-card">
              <div className="consultation-side-icon">
                <Stethoscope size={27} />
              </div>
              <h3>How It Works</h3>

              <div className="consultation-step">
                <span>01</span>
                <div>
                  <strong>Submit Your Request</strong>
                  <p>
                    Provide your contact details and consultation preference.
                  </p>
                </div>
              </div>

              <div className="consultation-step">
                <span>02</span>
                <div>
                  <strong>Make Payment</strong>
                  <p>Pay the consultation fee set by the hospital.</p>
                </div>
              </div>

              <div className="consultation-step">
                <span>03</span>
                <div>
                  <strong>Hospital Approval</strong>
                  <p>
                    The hospital verifies payment and assigns a doctor.
                  </p>
                </div>
              </div>

              <div className="consultation-step">
                <span>04</span>
                <div>
                  <strong>Attend Your Consultation</strong>
                  <p>
                    Receive your confirmed appointment and private meeting link.
                  </p>
                </div>
              </div>
            </div>

            <div className="consultation-security-card">
              <ShieldCheck size={25} />
              <div>
                <strong>Your Privacy Matters</strong>
                <p>
                  Consultation requests and meeting details should
                  only be accessible to authorized participants.
                </p>
              </div>
            </div>

            <div className="consultation-help-card">
              <Clock3 size={21} />
              <div>
                <strong>Need Assistance?</strong>
                <p>Contact Zenith Medical Centre for enquiries.</p>
                <a href="tel:+2348102494040">
                  +234 810 249 4040
                </a>
              </div>
            </div>
          </aside>
        </div>

        <div className="consultation-emergency">
          <CheckCircle2 size={19} />
          <p>
            Online consultations are not intended for medical emergencies.
            If you need urgent medical attention, visit the nearest
            appropriate emergency facility.
          </p>
        </div>
      </div>
    </section>
  );
}

export default OnlineConsultation;
