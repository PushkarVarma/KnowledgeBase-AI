# KnowledgeBase AI – Frontend

This frontend has been reorganized into smaller React modules while preserving the existing application behavior and styling.

## Project structure

```text
src/
├── api/
│   └── apiClient.js
├── components/
│   ├── chat/
│   │   ├── ChatView.jsx
│   │   └── PdfPreviewDialog.jsx
│   ├── common/
│   │   └── UiComponents.jsx
│   └── layout/
│       └── AppLayout.jsx
├── pages/
│   ├── AuthScreen.jsx
│   ├── DashboardView.jsx
│   ├── KnowledgeBaseView.jsx
│   └── KnowledgeBasesView.jsx
├── utils/
│   └── format.js
├── App.jsx
├── index.css
└── main.jsx
```

## Run locally

1. Install dependencies: `npm install`
2. Configure the backend URL in `.env` using the variable shown in `.env.example`.
3. Start Vite: `npm run dev`
4. Create a production build: `npm run build`

## Notes

- `App.jsx` remains the central state and workflow controller.
- API requests remain in `src/api/apiClient.js`.
- Existing CSS and visual styles are retained in `src/index.css`.
- Do not commit `.env` because it may contain local configuration or secrets.
- `node_modules` and the generated `dist` folder are intentionally excluded from this source ZIP. Run `npm install` to recreate dependencies.
