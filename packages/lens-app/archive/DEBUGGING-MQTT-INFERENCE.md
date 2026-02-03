# Debugging: MQTT Inference Toggle Not Working on Mobile

**Version**: 0.1.1-mqtt-fix
**Date**: 2026-02-02
**Issue**: "Enable Remote Control" toggle works, but "MQTT Inference Provider" toggle doesn't work on mobile devices

---

## ✅ What Works

### Enable Remote Control Toggle
- **Location**: Settings page → Control Channel section
- **Behavior**: Toggle changes state, MQTT connection established, status indicator updates
- **Flow**:
  1. User clicks toggle → `handleToggle('enableControlChannel')` called
  2. `updateSettings({ enableControlChannel: newValue })` updates Zustand store
  3. `ShellWithControl` re-renders (line 73-74 in main.tsx)
  4. `controlUrl` changes from `undefined` → `ws://...`
  5. `LensControlProvider` re-mounts due to `key={controlUrl || 'local-mode'}` (line 102)
  6. `useLensControl` hook creates new MQTT connection
  7. ✅ **Works on both desktop and mobile**

---

## ❌ What Doesn't Work

### MQTT Inference Provider Toggle
- **Location**: Settings page → Inference section
- **Behavior**: Toggle might change visually but provider doesn't connect
- **Expected Flow**:
  1. User clicks toggle → `handleToggle('enableInference')` called
  2. `updateSettings({ enableInference: newValue })` updates Zustand store
  3. `LensPage` should re-render with new `settings.enableInference`
  4. `LensViewer` should receive new prop `enableInference={settings.enableInference}`
  5. `useEffect` in LensViewer (line 184-220) should trigger
  6. `MqttProvider` should register and connect
  7. ❌ **Doesn't work on mobile (works on desktop?)**

---

## 🔍 Potential Root Causes

### 1. **Zustand Store Not Notifying Mobile Browser**
**Likelihood**: HIGH
**Reason**: Mobile browsers may handle state updates differently

**Evidence to check**:
- Does `[SettingsPage] Toggle enableInference: false → true` appear in console?
- Does `[LensPage] Zustand selector called` get triggered?
- Does `[LensPage] useEffect triggered` appear?

**If this is the problem**: The selector in LensPage isn't being called when settings change

---

### 2. **React Re-render Not Happening**
**Likelihood**: MEDIUM
**Reason**: Mobile React DevTools might have issues, or re-render is batched

**Evidence to check**:
- Does `[LensPage] Rendered with settings` show updated `enableInference`?
- Does `[LensViewer] Render with props` show new `enableInference` value?

**If this is the problem**: LensPage or LensViewer isn't re-rendering with new props

---

### 3. **useEffect Dependencies Not Triggering**
**Likelihood**: MEDIUM
**Reason**: Mobile browsers might handle dependency arrays differently

**Evidence to check**:
- Does `[LensViewer] MQTT inference effect triggered` appear?
- Does `enableInference` value match between logs?

**Location**: `LensViewer.tsx` line 184:
```tsx
useEffect(() => {
    // Should trigger when enableInference changes
}, [orchestrator, registerProvider, unregisterProvider, enableInference, ...]);
```

**If this is the problem**: useEffect isn't running when `enableInference` changes

---

### 4. **Touch Event vs Click Event Issue**
**Likelihood**: LOW (we fixed this)
**Reason**: Mobile uses touch events

**Status**: ✅ Fixed with `onTouchEnd` handler in SettingsToggle (line 238)

---

### 5. **localStorage Persistence Issue**
**Likelihood**: LOW
**Reason**: Mobile incognito mode blocks localStorage

**Evidence to check**:
- Does `[Lens] localStorage is available ✓` appear?
- Is the browser in incognito/private mode?

**If this is the problem**: Settings aren't persisting across navigations

---

### 6. **Orchestrator Not Ready**
**Likelihood**: LOW
**Reason**: Timing issue where provider registers before orchestrator is ready

**Evidence to check**:
- Does `[LensViewer] Registering MQTT inference provider` appear?
- Does warning `Orchestrator not initialized yet` appear?

**Location**: `useDataOrchestrator.ts` line 115-118

---

### 7. **Props Not Propagating**
**Likelihood**: MEDIUM
**Reason**: LensViewer might not receive updated props

**Evidence to check**:
```
[LensPage] Rendered with settings: { enableInference: true }
[LensViewer] Render with props: { enableInference: false }  ← MISMATCH
```

**If this is the problem**: Props aren't being passed correctly from LensPage to LensViewer

---

## 🧪 Debugging Checklist

Use mobile Chrome DevTools (Remote Debugging) to verify:

1. **Version Check**:
   ```
   [Lens App v0.1.1-mqtt-fix] Initializing...
   ```
   ✅ Confirms new code is loaded

2. **Toggle Click**:
   ```
   [SettingsToggle] MQTT Inference Provider clicked (current: false)
   [SettingsToggle] MQTT Inference Provider toggle executed via touch
   ```
   ✅ Confirms touch event works

3. **Store Update**:
   ```
   [SettingsPage] Toggle enableInference: false → true
   [SettingsPage] Settings after update (enableInference): true
   ```
   ✅ Confirms Zustand updates

4. **LensPage Notification**:
   ```
   [LensPage] Zustand selector called, enableInference: true
   [LensPage] Rendered with settings: { enableInference: true }
   ```
   ✅ Confirms LensPage sees the change

5. **LensViewer Props**:
   ```
   [LensViewer] Render with props: { enableInference: true }
   ```
   ✅ Confirms props arrive

6. **Provider Registration**:
   ```
   [LensViewer] MQTT inference effect triggered - enabled: true
   [LensViewer] Registering MQTT inference provider: ws://...
   [LensViewer] Provider registered successfully
   ```
   ✅ Confirms provider starts

---

## 🔧 Possible Fixes (if above logs reveal issues)

### Fix 1: Force Re-render with Key Prop
If props aren't updating:
```tsx
<LensViewer
    key={`inference-${settings.enableInference}`}  // Force re-mount
    enableInference={settings.enableInference}
/>
```

### Fix 2: Use Direct Zustand Selector
If LensPage isn't notifying:
```tsx
// Instead of:
const settings = useSettingsStore((state) => state.settings);

// Use:
const enableInference = useSettingsStore((state) => state.settings.enableInference);
```

### Fix 3: Force Update with Callback
If Zustand isn't notifying mobile:
```tsx
const handleToggle = (key) => {
    updateSettings({ [key]: newValue });

    // Force re-render
    setTimeout(() => {
        console.log('Force check:', useSettingsStore.getState().settings[key]);
    }, 100);
};
```

### Fix 4: Use useEffect to Watch Settings
If re-renders aren't happening:
```tsx
// In LensPage
const [inferenceEnabled, setInferenceEnabled] = useState(settings.enableInference);

useEffect(() => {
    setInferenceEnabled(settings.enableInference);
}, [settings.enableInference]);
```

---

## 📊 Comparison: Working vs Not Working

| Aspect | Enable Remote Control (✅) | MQTT Inference (❌) |
|--------|---------------------------|-------------------|
| Toggle Component | SettingsToggle ✅ | SettingsToggle ✅ |
| Store Update | updateSettings ✅ | updateSettings ✅ |
| Parent Re-mount | `key` prop on Provider ✅ | No key prop ❌ |
| Consumer Type | Context Provider | Component Prop |
| useEffect Deps | In useLensControl | In LensViewer |
| Cleanup | Auto (unmount) ✅ | Manual (useEffect) ⚠️ |

**KEY DIFFERENCE**: Remote Control uses `key` prop to force re-mount, Inference relies on prop updates triggering useEffect.

---

## 🎯 Next Steps

1. **Open mobile Chrome DevTools** (chrome://inspect)
2. **Navigate to Settings page**
3. **Toggle "MQTT Inference Provider"**
4. **Check console for logs** in this order:
   - SettingsToggle logs
   - SettingsPage logs
   - LensPage logs
   - LensViewer logs
5. **Identify where the chain breaks**
6. **Apply appropriate fix** from "Possible Fixes" section

---

## 📝 Notes

- Both toggles use the same Zustand store
- Both toggles use the same SettingsToggle component
- Both settings are local-only (not in REMOTE_SETTINGS)
- Main difference: Remote Control re-mounts provider, Inference updates props
