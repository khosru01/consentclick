import { useState } from "react";
import { useLoaderData, useFetcher } from "react-router";
import { authenticate } from "../shopify.server";

const defaults = {
  enabled: true,
  textColor: "#ffffff",
  bgColor: "#222222",
  acceptColor: "#4CAF50",
};

export const loader = async ({ request }) => {
  const { admin } = await authenticate.admin(request);
  const response = await admin.graphql(`#graphql
    query {
      currentAppInstallation {
        metafield(namespace: "consentclick", key: "settings") { value }
      }
    }
  `);
  const json = await response.json();
  const saved = json.data.currentAppInstallation.metafield;
  return { settings: saved ? JSON.parse(saved.value) : defaults };
};

export const action = async ({ request }) => {
  const { admin } = await authenticate.admin(request);
  const formData = await request.formData();
  const settings = JSON.parse(formData.get("settings"));

  const idResponse = await admin.graphql(`#graphql
    query { currentAppInstallation { id } }
  `);
  const idJson = await idResponse.json();
  const ownerId = idJson.data.currentAppInstallation.id;

  const response = await admin.graphql(
    `#graphql
    mutation SaveSettings($metafields: [MetafieldsSetInput!]!) {
      metafieldsSet(metafields: $metafields) {
        userErrors { message }
      }
    }`,
    {
      variables: {
        metafields: [
          {
            ownerId,
            namespace: "consentclick",
            key: "settings",
            type: "json",
            value: JSON.stringify(settings),
          },
        ],
      },
    },
  );
  const json = await response.json();
  const errors = json.data.metafieldsSet.userErrors;
  return { ok: errors.length === 0 };
};

export default function SettingsPage() {
  const { settings } = useLoaderData();
  const fetcher = useFetcher();
  const [enabled, setEnabled] = useState(settings.enabled);
  const [textColor, setTextColor] = useState(settings.textColor);
  const [bgColor, setBgColor] = useState(settings.bgColor);
  const [acceptColor, setAcceptColor] = useState(settings.acceptColor);

  const saving = fetcher.state !== "idle";

  const handleSave = () => {
    fetcher.submit(
      { settings: JSON.stringify({ enabled, textColor, bgColor, acceptColor }) },
      { method: "POST" },
    );
  };

  return (
    <div style={{ padding: 24, maxWidth: 480, fontFamily: "sans-serif" }}>
      <h1>ConsentClick Settings</h1>

      <p>
        <label>
          <input
            type="checkbox"
            checked={enabled}
            onChange={(e) => setEnabled(e.target.checked)}
          />{" "}
          Enable cookie consent banner
        </label>
      </p>

      <p>
        <label>
          Text color:{" "}
          <input type="color" value={textColor} onChange={(e) => setTextColor(e.target.value)} />
        </label>
      </p>

      <p>
        <label>
          Background color:{" "}
          <input type="color" value={bgColor} onChange={(e) => setBgColor(e.target.value)} />
        </label>
      </p>

      <p>
        <label>
          Accept button color:{" "}
          <input type="color" value={acceptColor} onChange={(e) => setAcceptColor(e.target.value)} />
        </label>
      </p>

      <button onClick={handleSave} disabled={saving}>
        {saving ? "Saving..." : "Save"}
      </button>

      {fetcher.data?.ok && <p>Settings saved!</p>}
      {fetcher.data && !fetcher.data.ok && <p>Something went wrong.</p>}
    </div>
  );
}