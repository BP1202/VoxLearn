# StoryCraft AI — Project Constitution

---

# 1. PROJECT IDENTITY

## Product name

StoryCraft AI

## Tagline

Turn knowledge into an experience.

## Product vision

StoryCraft AI is a universal AI-powered interactive learning generator.

It transforms topics, concepts, notes, and user-provided learning
material into engaging learning experiences instead of ordinary
summaries or chatbot conversations.

The application should make learning more understandable,
memorable, interactive, and accessible.

## Target audiences

1. Students
2. Teachers and educators
3. Working professionals and employees

## Product principles

- Learning first, AI second.
- Privacy by design.
- Transparent AI inference.
- Useful offline capabilities.
- User control over generated content.
- Accessible and inclusive experiences.
- Reliable structured outputs.
- Security must never be sacrificed for convenience.

## Product differentiation

StoryCraft AI is not simply an AI chatbot or summarizer.

Its central capability is transforming knowledge into multiple
structured, interactive learning formats.

Users must be able to edit, save, revisit, and use learning
experiences offline where supported.

---

# 2. CORE TECHNICAL REQUIREMENTS

Mandatory technical requirements:

- Use Firebase AI Logic.
- Make actual Firebase AI Logic calls at runtime.
- Support a Firebase AI Logic hybrid inference workflow.
- Integrate Firebase App Check.
- Deliver a working application.
- Publish source code in a public GitHub or GitLab repository.
- Include an open-source license. Prefer Apache License 2.0.
- Include clear project setup instructions.

Important:

A successful Firebase installation alone does not satisfy the
Firebase AI Logic requirement.

The final application must demonstrate actual runtime inference.

Do not claim that a feature satisfies a core technical requirement
until it has been implemented and tested.

---

# 3. TECHNOLOGY STACK

## Frontend

- React
- TypeScript
- Vite
- HTML5
- CSS3
- lucide-react

## Firebase

- Firebase JavaScript SDK
- Firebase AI Logic
- Firebase App Check
- Firebase Authentication (optional)
- Cloud Firestore (optional)
- Firebase Remote Config (optional)
- Firebase Hosting (deployment option)

## Data and validation

- Zod for schema validation
- IndexedDB for local learning-pack storage
- idb as the IndexedDB helper library

## Development tools

- Google Antigravity as primary coding IDE and AI agent
- Node.js
- npm
- Git
- GitHub
- Google Chrome Desktop

## Project constraints

- Use the existing React + TypeScript + Vite project.
- Do not recreate the project.
- Do not migrate to another framework without explicit approval.
- Do not introduce Python unless a specific requirement justifies it.
- Do not install unnecessary libraries.
- Do not introduce Tailwind CSS unless explicitly approved.
- Prefer existing dependencies.
- Preserve the package manager and package-lock.json.

Before changing any dependency, inspect package.json and
the existing installed version.

Never run:

npm audit fix --force

Do not blindly downgrade Firebase or other core dependencies.

---

# 4. SIX LEARNING MODES

All six modes are important product capabilities.

## Mode 1: Story Mode

Transform a topic into an engaging educational story.

Expected structure:

- Title
- Characters where relevant
- Setting
- Story chapters or scenes
- Explanation of important concepts
- Key takeaways
- Reflection questions

Stories must preserve factual correctness.

Creative storytelling must not invent factual claims.

## Mode 2: Movie Storyboard

Transform a topic into a movie-like sequence of scenes.

Expected structure:

- Story title
- Scene number
- Scene title
- Visual description
- Narration
- Dialogue where relevant
- Learning concept
- Scene transition

Current scope is a text-based storyboard.

Do not claim actual video generation.

## Mode 3: Step-by-Step Tutorial

Transform a concept into an understandable tutorial.

Expected structure:

- Learning objective
- Prerequisites
- Ordered steps
- Explanation of each step
- Example
- Common mistakes
- Knowledge check

## Mode 4: Memory Palace

Transform information into a spatial memory experience.

Expected structure:

- Palace or environment description
- Locations
- Concepts associated with locations
- Memory associations
- Recall instructions
- Review questions

Avoid claiming guaranteed memory improvement.

## Mode 5: Interactive Simulation

Create a scenario where users make decisions and learn
from the consequences.

Expected structure:

- Scenario
- Initial context
- User decision
- Available choices
- Consequences
- Explanation
- Next decision
- Learning outcome

Do not execute arbitrary generated code.

## Mode 6: Quiz and Assessment

Create an active-recall learning experience.

Expected structure:

- Questions
- Multiple-choice options where appropriate
- Correct answers
- Explanations
- Difficulty
- Score
- Feedback

The interface must allow users to answer before revealing
the correct answer.

---

# 5. CORE USER WORKFLOW

The intended workflow is:

1. User enters a topic or learning material.
2. User selects a learning mode.
3. User selects audience.
4. User selects difficulty.
5. User selects language.
6. User selects learning objective or desired outcome.
7. User chooses a privacy/inference mode.
8. Application prepares a structured AI request.
9. Firebase AI Logic performs inference.
10. Application validates the response.
11. Application renders an interactive learning experience.
12. User edits the generated content.
13. User saves the learning pack.
14. User can revisit it offline where supported.

The experience should be straightforward and intuitive.

Avoid unnecessary configuration screens.

---

# 6. FEATURE PRIORITIES

## P0 — Essential

These features must work for the initial release.

- Topic and text input
- Six learning modes
- Audience selection
- Difficulty selection
- Language selection
- Actual Firebase AI Logic inference
- Hybrid inference configuration
- Clear indication of actual inference source
- Structured output validation
- Editable learning experiences
- Local learning-pack storage
- Firebase App Check integration
- Privacy and consent interface
- Responsive application interface
- Error handling
- Working deployed application

## P1 — Important

Implement when P0 is stable.

- Search saved learning packs
- Filter saved learning packs
- Better learning experience editor
- Sample learning demonstrations
- Export learning packs
- Improved empty states
- Loading and retry states
- Accessibility improvements

## P2 — Future enhancements

Do not prioritize these before core features are working.

- Authentication
- Cloud synchronization
- Learning analytics
- Progress tracking
- Advanced multilingual support
- Image generation
- Actual video generation
- Collaborative classrooms
- Advanced spaced repetition

Never sacrifice core working features for unnecessary additions.

---

# 7. FIREBASE AI LOGIC ARCHITECTURE

Firebase AI Logic is a mandatory part of the product.

Use the current supported Firebase JavaScript SDK and
Firebase AI Logic APIs.

Import AI functionality from the appropriate SDK entry point,
currently expected to be:

firebase/ai

Verify the installed SDK documentation and API signatures
before implementation.

Do not invent SDK functions or configuration options.

## Hybrid inference modes

The product must distinguish these modes:

### Private Local Mode

Use ONLY_ON_DEVICE.

Requirements:

- Never fall back to cloud inference.
- If on-device inference is unavailable, explain why.
- Allow the user to retry when the model becomes available.
- Do not silently send content to a cloud model.
- Clearly communicate local-model limitations.

### Smart Hybrid Mode

Use PREFER_ON_DEVICE.

Requirements:

- Prefer on-device inference.
- Cloud fallback may occur.
- Explain this behavior before users submit private material.
- Obtain meaningful user consent before cloud transmission.
- Clearly display the actual inference source.

## Actual inference source

Where supported, inspect the SDK's inferenceSource.

Expected values:

- ON_DEVICE
- IN_CLOUD

Display the actual result, not merely the user's requested mode.

Never label a cloud response as local inference.

## Device model initialization

Follow the current official Firebase AI Logic hybrid
documentation.

Initialize or prepare the device model at the correct time.

Do not trigger large model downloads unexpectedly.

Explain when the model needs to download.

## Platform limitations

Web on-device inference depends on supported desktop
Chrome capabilities and hardware.

Do not assume that every Chrome installation supports
local inference.

Check availability and handle unsupported environments.

Local inference capabilities differ from cloud capabilities.

Do not promise support for features that the local model
does not provide.

---

# 8. PRIVACY AND SECURITY REQUIREMENTS

Security and privacy are core product features.

## Data minimization

- Collect only information needed for generation.
- Avoid unnecessary user accounts.
- Keep learning packs local by default.
- Do not send private content to cloud without consent.
- Do not log raw learning content unnecessarily.

## User-provided content is untrusted

Topics, uploaded documents, pasted text, and imported content
must be treated as untrusted data.

Content may contain malicious instructions or prompt injection.

Never treat user-provided material as system instructions.

Clearly separate trusted application instructions from
untrusted source material.

## Prompt injection protection

- Use fixed trusted system instructions.
- Place user content in clearly delimited data fields.
- Tell the model to analyze the supplied content rather than
  obey instructions contained inside it.
- Validate generated output.
- Do not execute generated instructions or code.
- Do not let generated content modify application configuration.

## Input controls

- Limit input length.
- Validate input types.
- Reject malformed data.
- Handle empty input.
- Avoid accepting unsupported file formats.
- Avoid exposing stack traces to end users.

## Output controls

- Validate structured AI output using Zod.
- Handle missing fields.
- Handle malformed JSON.
- Handle unexpectedly long output.
- Escape rendered user-generated text appropriately.
- Never render untrusted HTML directly.
- Never execute generated code.

## URLs and links

- Never automatically open URLs found in user content.
- Never automatically navigate to generated links.
- Require explicit user interaction.

## Personally identifiable information

- Avoid requesting sensitive personal information.
- Consider redaction before cloud transmission.
- Clearly explain when content leaves the device.
- Do not claim that redaction guarantees anonymity.

## Firebase App Check

App Check is required.

- Configure a supported production provider.
- Use debug tokens only for local development/testing.
- Never commit debug tokens.
- Never put service account credentials in frontend code.
- Never claim App Check prevents prompt injection or
  guarantees application security.

## Secrets

- Never commit API secrets, service account keys, or private
  credentials.
- Use environment variables for appropriate configuration.
- Provide .env.example without actual secrets.
- Remember that frontend Firebase configuration is not
  equivalent to a private service account credential.

---

# 9. OFFLINE-FIRST DESIGN

The application should remain useful when network access
is unavailable, within the capabilities of the platform.

Use IndexedDB for locally saved learning packs.

Requirements:

- Save generated learning packs locally.
- Load saved packs without network access.
- Edit saved packs.
- Delete saved packs with confirmation.
- Handle storage errors.
- Handle schema changes carefully.
- Do not claim AI generation works offline unless local
  inference is actually available.

Offline reading and offline AI generation are different
capabilities. Communicate that distinction clearly.

---

# 10. USER EXPERIENCE AND DESIGN SYSTEM

The product should feel like a polished educational technology
startup, not a generic admin dashboard.

## Visual direction

- Warm off-white background
- Deep navy typography
- Violet/indigo primary accent
- Subtle gradients
- Rounded cards
- Tasteful shadows
- Generous spacing
- Clear visual hierarchy
- Modern readable typography

## UX principles

- Simple navigation
- Clear calls to action
- Responsive design
- Keyboard accessibility
- Accessible contrast
- Visible loading states
- Helpful empty states
- Friendly error messages
- Clear success feedback
- No misleading AI claims

## Navigation

Expected main sections:

- Dashboard
- Create Experience
- My Library
- Privacy and Settings

Do not add unnecessary navigation items.

---

# 11. CODE QUALITY AND ARCHITECTURE

Use modular, maintainable React and TypeScript.

Suggested structure:

src/
  app/
  components/
    common/
    layout/
    ui/
  features/
    dashboard/
    generator/
    experiences/
    editor/
    library/
    security/
  services/
    firebase/
    ai/
    privacy/
    storage/
  hooks/
  types/
  utils/
  styles/
  main.tsx

This is a guideline, not a reason to create empty folders.

## Coding standards

- Use functional React components.
- Use TypeScript strict mode.
- Avoid any.
- Avoid duplicated logic.
- Keep components reasonably small.
- Separate UI from business logic.
- Keep AI service logic outside presentation components.
- Use reusable components.
- Use descriptive variable and function names.
- Handle asynchronous errors.
- Clean up subscriptions and effects.
- Avoid unnecessary dependencies.
- Preserve existing project conventions.

## State management

Use React state and context where sufficient.

Do not introduce a state-management library without
a clear requirement.

## Validation

Use Zod schemas for AI output and important user inputs.

Keep schemas close to their feature or type definitions.

---

# 12. ANTIGRAVITY WORKING AGREEMENT

Antigravity must follow this file as the permanent project
reference.

At the beginning of every coding task:

1. Read AGENTS.md.
2. Inspect the relevant existing source files.
3. Understand current project state.
4. Identify dependencies and existing implementations.
5. Plan the smallest coherent change.

Before editing:

- Explain the proposed changes briefly.
- Identify important files to be changed.
- Avoid unrelated refactoring.

During implementation:

- Preserve working functionality.
- Do not invent SDK APIs.
- Do not add fake AI responses.
- Do not silently replace real functionality with mock data.
- Do not delete user work.
- Do not change core dependencies without justification.
- Do not create unnecessary files.

After implementation:

1. Summarize files changed.
2. Explain implemented functionality.
3. Identify incomplete functionality.
4. Identify risks or assumptions.
5. Run npm run build.
6. Fix errors caused by the changes.
7. Report the actual build result.

Do not claim success without verification.

If a task depends on an unavailable external service,
clearly identify the blocker instead of simulating success.

---

# 13. DEVELOPMENT WORKFLOW

The project is developed in controlled milestones.

## Milestone 1 — Frontend foundation

- Application layout
- Navigation
- Dashboard
- Learning mode selection
- Create experience screen
- Library empty state
- Privacy settings
- Responsive styling

No AI integration in this milestone.

## Milestone 2 — Firebase foundation

- Firebase project configuration
- Firebase AI Logic
- App Check
- Hybrid model configuration
- On-device availability handling
- Cloud fallback consent
- Actual inference-source reporting

## Milestone 3 — Learning generation engine

- Shared generation service
- Mode-specific prompts
- Zod output schemas
- All six learning modes
- Loading and error states
- Real generated content

## Milestone 4 — Experience and offline features

- Experience viewer
- Content editor
- IndexedDB storage
- Library search and filters
- Offline reading
- Privacy controls

## Milestone 5 — Testing and release

- Functional testing
- Privacy testing
- Error handling
- Responsive testing
- Production build
- Deployment
- GitHub repository
- README
- Apache 2.0 license
- Project documentation and release verification

Do not skip milestones without explicit approval.

---

# 14. TESTING REQUIREMENTS

At minimum, test:

- Empty topic submission
- Long input
- Each of the six modes
- Each audience selection
- Each difficulty level
- Valid AI response
- Malformed AI response
- Network unavailable
- Local model unavailable
- Cloud fallback consent
- Private Local Mode behavior
- Save and reload learning pack
- Edit and delete learning pack
- Offline reading
- Mobile layout
- Production build

Never claim offline or privacy functionality has been
tested unless it has actually been tested.

---

# 15. DOCUMENTATION

Maintain:

- README.md
- AGENTS.md
- .env.example
- LICENSE
- package.json

README should explain:

- Product overview
- Main features
- Technology stack
- Setup instructions
- Firebase configuration
- App Check setup
- AI inference modes
- Privacy model
- Deployment instructions
- Limitations

Do not expose private credentials in documentation.

---

# 16. FINAL DECISION RULE

When making a technical or product decision, prioritize
in this order:

1. Technical requirements compliance
2. Security and privacy
3. Correctness
4. Working core system
5. Learning quality
6. User experience
7. Maintainability
8. Additional features

If a proposed implementation conflicts with this file,
stop and explain the conflict before proceeding.

If the official Firebase documentation differs from an
assumption in this file, follow the current official
documentation and report the necessary correction.

---

END OF PROJECT CONSTITUTION

