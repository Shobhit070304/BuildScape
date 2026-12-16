"use client";

import type { ComponentProps } from "react";
import { GoogleOAuthProvider, GoogleLogin } from "@react-oauth/google";

const GOOGLE_CLIENT_ID = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID ?? "";

export function GoogleSignInButton(props: ComponentProps<typeof GoogleLogin>) {
  if (!GOOGLE_CLIENT_ID) {
    return null;
  }
  return (
    <GoogleOAuthProvider clientId={GOOGLE_CLIENT_ID}>
      <GoogleLogin {...props} />
    </GoogleOAuthProvider>
  );
}
