"use client"

import { LoadScript } from '@react-google-maps/api';
import { Libraries } from "@react-google-maps/api";
const LIBRARIES : Libraries = ['places'] as const;
const googleMapsApiKey =  process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY

export default function GoogleMapsProvider({ children }: { children: React.ReactNode }) {
  return (
    <LoadScript
      googleMapsApiKey={googleMapsApiKey!}
      libraries={LIBRARIES}
    >
      {children}
    </LoadScript>
  );
}