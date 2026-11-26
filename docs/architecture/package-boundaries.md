# Package Boundaries

The following inventory describes target responsibilities,
not existing workspace packages or release authorization.

| Package | Primary ownership |
| --- | --- |
| core | Shared runtime infrastructure |
| theme | Styling tokens and theme behavior |
| i18n | Localization and translation |
| env | Environment setup and workspace schematics |
| http | Typed Angular HTTP access |
| select | Selection and combobox behavior |
| menu | Menu interaction and actions |
| datepicker | Calendar, date, time, and picker behavior |
| modal | Dialog lifecycle and typed results |
| toast | Notification lifecycle and presentation |
| table | Structured data presentation and interaction |
| forms | Form-control foundation and specialized inputs |

Forms release admission remains pending.

## Popup consolidation

The independent Popup package will not be rebuilt
as a separate V2 package.

Required positioning, dismissal, platform,
and ownership infrastructure migrates to Core.

Existing npm publications remain historical artifacts.

Do not create a Popup compatibility facade.

## Modal

Rebuild Modal without its queue strategy.

Ownership, typed results, guards, close behavior,
and presentation ordering require explicit specifications.

Application workflows own dialog sequencing.

This decision does not prohibit queues in domains
such as notifications or future upload operations.

## Future candidates

Uploader, accordion, sidebar, and image-preview
capabilities remain future scope candidates.

Do not create packages until their scope,
ownership, and release admission are approved.
