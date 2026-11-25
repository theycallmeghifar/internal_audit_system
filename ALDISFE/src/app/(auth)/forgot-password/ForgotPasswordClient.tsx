"use client";

import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";
import {
  forgotPasswordApi,
  verifyOtpApi,
  resetPasswordApi,
} from "@/lib/auth";

type ForgotPasswordStep = "email" | "otp" | "reset";

export default function ForgotPasswordClient() {
  const router = useRouter();

  const [step, setStep] = useState<ForgotPasswordStep>("email");
  const [email, setEmail] = useState("");
  const [otpCode, setOtpCode] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const [successMessage, setSuccessMessage] = useState("");
  const [isLoading, setIsLoading] = useState(false);

  async function handleSendOtp(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMessage("");
    setSuccessMessage("");
    setIsLoading(true);

    try {
      const msg = await forgotPasswordApi(email.trim());
      setSuccessMessage(msg);
      setStep("otp");
    } catch (err: unknown) {
      if (err instanceof Error) {
        setErrorMessage(err.message);
      } else {
        setErrorMessage("Gagal mengirim kode verifikasi.");
      }
    } finally {
      setIsLoading(false);
    }
  }

  async function handleVerifyOtp(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMessage("");
    setSuccessMessage("");
    setIsLoading(true);

    try {
      await verifyOtpApi(email.trim(), otpCode.trim());
      setSuccessMessage("Kode verifikasi valid. Silakan buat kata sandi baru.");
      setStep("reset");
    } catch (err: unknown) {
      if (err instanceof Error) {
        setErrorMessage(err.message);
      } else {
        setErrorMessage("Kode verifikasi tidak sesuai.");
      }
    } finally {
      setIsLoading(false);
    }
  }

  async function handleResetPassword(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMessage("");
    setSuccessMessage("");

    if (newPassword.length < 8) {
      setErrorMessage("Password minimal 8 karakter.");
      return;
    }

    if (newPassword !== confirmPassword) {
      setErrorMessage("Konfirmasi password tidak sama.");
      return;
    }

    setIsLoading(true);

    try {
      const msg = await resetPasswordApi(
        email.trim(),
        otpCode.trim(),
        newPassword,
        confirmPassword
      );
      setSuccessMessage(msg);
      setTimeout(() => {
        router.push("/login");
      }, 1500);
    } catch (err: unknown) {
      if (err instanceof Error) {
        setErrorMessage(err.message);
      } else {
        setErrorMessage("Gagal mengubah kata sandi.");
      }
    } finally {
      setIsLoading(false);
    }
  }

  return (
    <div className="app-container app-theme-white body-tabs-shadow">
      <div className="app-container">
        <div className="h-100">
          <div className="h-100 no-gutters row">
            <div className="h-100 d-flex bg-white justify-content-center align-items-center col-md-12 col-lg-8">
              <div className="mx-auto app-login-box col-sm-12 col-md-10 col-lg-9">
                <div className="login-logo mb-4" />

                <h4 className="mb-0">
                  <span className="d-block">Forgot Password,</span>
                  <span>Reset your account password.</span>
                </h4>

                <h6 className="mt-3 text-muted">
                  Internal Audit System — password recovery.
                </h6>

                <div className="divider row" />

                {errorMessage && (
                  <div className="alert alert-danger" role="alert">
                    <i className="fa fa-exclamation-circle mr-2" />
                    {errorMessage}
                  </div>
                )}

                {successMessage && (
                  <div className="alert alert-success" role="alert">
                    <i className="fa fa-check-circle mr-2" />
                    {successMessage}
                  </div>
                )}

                {step === "email" && (
                  <form onSubmit={handleSendOtp}>
                    <div className="form-row">
                      <div className="col-md-12">
                        <div className="position-relative form-group">
                          <label htmlFor="email">Email Terdaftar</label>
                          <input
                            name="email"
                            id="email"
                            placeholder="Email here..."
                            type="email"
                            className="form-control"
                            value={email}
                            onChange={(event) => setEmail(event.target.value)}
                            disabled={isLoading}
                            required
                          />
                        </div>
                      </div>
                    </div>

                    <div className="divider row" />

                    <div className="d-flex align-items-center">
                      <button
                        type="button"
                        className="btn-lg btn btn-link"
                        onClick={() => router.push("/login")}
                        disabled={isLoading}
                      >
                        Back to Login
                      </button>

                      <div className="ml-auto">
                        <button
                          type="submit"
                          className="btn-hover-shine btn-shadow btn btn-primary btn-lg"
                          disabled={isLoading}
                        >
                          {isLoading ? (
                            <>
                              <span
                                className="spinner-border spinner-border-sm mr-2"
                                role="status"
                                aria-hidden="true"
                              />
                              Sending Code...
                            </>
                          ) : (
                            "Send Code"
                          )}
                        </button>
                      </div>
                    </div>
                  </form>
                )}

                {step === "otp" && (
                  <form onSubmit={handleVerifyOtp}>
                    <div className="alert alert-info">
                      Verification code has been sent to:
                      <br />
                      <strong>{email}</strong>
                    </div>

                    <div className="form-row">
                      <div className="col-md-12">
                        <div className="position-relative form-group">
                          <label htmlFor="otpCode">Verification Code (6-Digit)</label>
                          <input
                            name="otpCode"
                            id="otpCode"
                            placeholder="123456"
                            type="text"
                            inputMode="numeric"
                            maxLength={6}
                            className="form-control text-center font-weight-bold"
                            style={{ fontSize: "24px", letterSpacing: "6px" }}
                            value={otpCode}
                            onChange={(event) =>
                              setOtpCode(event.target.value.trim())
                            }
                            disabled={isLoading}
                            required
                          />
                        </div>
                      </div>
                    </div>

                    <div className="divider row" />

                    <div className="d-flex align-items-center">
                      <button
                        type="button"
                        className="btn-lg btn btn-link"
                        onClick={() => {
                          setErrorMessage("");
                          setSuccessMessage("");
                          setStep("email");
                        }}
                        disabled={isLoading}
                      >
                        Change Email
                      </button>

                      <div className="ml-auto">
                        <button
                          type="submit"
                          className="btn-hover-shine btn-shadow btn btn-primary btn-lg"
                          disabled={isLoading}
                        >
                          {isLoading ? (
                            <>
                              <span
                                className="spinner-border spinner-border-sm mr-2"
                                role="status"
                                aria-hidden="true"
                              />
                              Verifying...
                            </>
                          ) : (
                            "Verify Code"
                          )}
                        </button>
                      </div>
                    </div>
                  </form>
                )}

                {step === "reset" && (
                  <form onSubmit={handleResetPassword}>
                    <div className="form-row">
                      <div className="col-md-6">
                        <div className="position-relative form-group">
                          <label htmlFor="newPassword">New Password</label>

                          <div className="input-group">
                            <input
                              name="newPassword"
                              id="newPassword"
                              placeholder="Min. 8 characters..."
                              type={showNewPassword ? "text" : "password"}
                              className="form-control"
                              value={newPassword}
                              onChange={(event) =>
                                setNewPassword(event.target.value)
                              }
                              disabled={isLoading}
                              required
                            />

                            <div className="input-group-append">
                              <button
                                type="button"
                                className="btn btn-outline-secondary"
                                onClick={() =>
                                  setShowNewPassword((prev) => !prev)
                                }
                                aria-label={
                                  showNewPassword
                                    ? "Hide password"
                                    : "Show password"
                                }
                                disabled={isLoading}
                              >
                                <i
                                  className={
                                    showNewPassword
                                      ? "fa fa-eye-slash"
                                      : "fa fa-eye"
                                  }
                                />
                              </button>
                            </div>
                          </div>
                        </div>
                      </div>

                      <div className="col-md-6">
                        <div className="position-relative form-group">
                          <label htmlFor="confirmPassword">
                            Repeat Password
                          </label>

                          <div className="input-group">
                            <input
                              name="confirmPassword"
                              id="confirmPassword"
                              placeholder="Repeat new password..."
                              type={showConfirmPassword ? "text" : "password"}
                              className="form-control"
                              value={confirmPassword}
                              onChange={(event) =>
                                setConfirmPassword(event.target.value)
                              }
                              disabled={isLoading}
                              required
                            />

                            <div className="input-group-append">
                              <button
                                type="button"
                                className="btn btn-outline-secondary"
                                onClick={() =>
                                  setShowConfirmPassword((prev) => !prev)
                                }
                                aria-label={
                                  showConfirmPassword
                                    ? "Hide password"
                                    : "Show password"
                                }
                                disabled={isLoading}
                              >
                                <i
                                  className={
                                    showConfirmPassword
                                      ? "fa fa-eye-slash"
                                      : "fa fa-eye"
                                  }
                                />
                              </button>
                            </div>
                          </div>
                        </div>
                      </div>
                    </div>

                    <div className="divider row" />

                    <div className="d-flex align-items-center">
                      <button
                        type="button"
                        className="btn-lg btn btn-link"
                        onClick={() => {
                          setErrorMessage("");
                          setSuccessMessage("");
                          setStep("otp");
                        }}
                        disabled={isLoading}
                      >
                        Back
                      </button>

                      <div className="ml-auto">
                        <button
                          type="submit"
                          className="btn-hover-shine btn-shadow btn btn-primary btn-lg"
                          disabled={isLoading}
                        >
                          {isLoading ? (
                            <>
                              <span
                                className="spinner-border spinner-border-sm mr-2"
                                role="status"
                                aria-hidden="true"
                              />
                              Resetting...
                            </>
                          ) : (
                            "Reset Password"
                          )}
                        </button>
                      </div>
                    </div>
                  </form>
                )}
              </div>
            </div>

            <div className="d-none d-lg-block col-lg-4">
              <div className="slider-light">
                <div className="slick-slider">
                  <div>
                    <div
                      className="position-relative h-100 d-flex justify-content-center align-items-center bg-premium-dark"
                      tabIndex={-1}
                    >
                      <div
                        className="slide-img-bg"
                        style={{
                          backgroundImage:
                            "url('/assets/images/originals/audit2.jpg')",
                        }}
                      />

                      <div className="slider-content">
                        <h3>Secure Password Recovery</h3>
                        <p>
                          Reset password akun Internal Audit System dengan
                          verifikasi kode keamanan 6 digit.
                        </p>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
