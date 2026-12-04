import { Suspense } from "react";
import BusinessPickerClient from "./BusinessPickerClient";

export default function BusinessIndexPage() {
  return (
    <Suspense fallback={null}>
      <BusinessPickerClient />
    </Suspense>
  );
}
