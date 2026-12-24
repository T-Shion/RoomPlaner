using System;
using System.Collections;
using System.Runtime.InteropServices;
using UnityEngine;
using UnityEngine.Scripting;

#if UNITY_EDITOR
[assembly: System.Runtime.CompilerServices.InternalsVisibleTo("Assembly-CSharp-Editor")]
#endif

namespace Roomly.Poc
{
    public sealed class PocBridge : MonoBehaviour
    {
        [Serializable] class Request
        {
            public string requestId = "", type = "";
            public Argument payload = new Argument();
        }
        [Serializable] class Argument { public string view = ""; }
        [Serializable] class Snapshot
        {
            public string view;
            public int count, id;
            public float x, z, fps, p95Ms;
        }
        [Serializable] class Message
        {
            public string requestId, type, error;
            public int stateVersion;
            public bool ok;
            public Snapshot payload;
        }

        public Camera viewer;
        public Transform[] furniture;
        public GameObject[] cutaway;
        Piece[] pieces;
        bool inside, wasLocked, ready;
        int version, dragging = -1, selected = -1;
        Vector3 offset;
        float yaw, pitch, lastAspect;

        // Measure Unity Update intervals locally. No per-frame messages cross the bridge.
        // Tenth-of-a-millisecond buckets (the last one includes stalls >= 1 s).
        // A headless Editor can exceed 12000 updates within a single second.
        readonly int[] intervals = new int[10001];
        double sampleStart, lastFrame;
        int frames;
        bool sampling;

#if UNITY_WEBGL && !UNITY_EDITOR
        [DllImport("__Internal")] static extern void RoomlyPost(string json);
#endif

        IEnumerator Start()
        {
#if UNITY_WEBGL && !UNITY_EDITOR
            WebGLInput.captureAllKeyboardInput = false;
            WebGLInput.stickyCursorLock = false;
#endif
            pieces = RoomLayout.Create();
            if (furniture.Length != pieces.Length) throw new InvalidOperationException("Invalid scene");
            SetView(false);
            yield return null;
            ready = true;
            Post("Ready");
        }

        void Post(string type, string id = "", string error = "", float fps = 0, float p95 = 0)
        {
            var state = new Snapshot
            {
                view = inside ? "fps" : "overview", count = pieces.Length,
                fps = fps, p95Ms = p95
            };
            if (selected >= 0)
            {
                var item = pieces[selected];
                state.id = item.Id;
                state.x = item.X;
                state.z = item.Z;
            }
            string json = JsonUtility.ToJson(new Message
            {
                type = type, requestId = id, error = error, ok = error == "",
                stateVersion = version, payload = state
            });
#if UNITY_WEBGL && !UNITY_EDITOR
            RoomlyPost(json);
#else
            Debug.Log(json);
#endif
        }

        [Preserve]
        public void Receive(string json)
        {
            Request request;
            try { request = JsonUtility.FromJson<Request>(json); }
            catch (ArgumentException) { request = null; }
            string id = request?.requestId ?? "";
            string error = "";
            if (!ready) return;
            if (id.Length == 0) error = "InvalidRequest";
            else if (request.type == "SetView")
            {
                string view = request.payload?.view;
                if (view != "fps" && view != "overview") error = "InvalidView";
                else if (sampling || dragging >= 0) error = "Busy";
                else SetView(view == "fps");
            }
            else if (request.type == "Measure")
            {
                if (sampling) error = "Busy";
                else
                {
                    frames = 0;
                    Array.Clear(intervals, 0, intervals.Length);
                    sampling = true;
                    sampleStart = lastFrame = Time.realtimeSinceStartupAsDouble;
                }
            }
            else if (request.type != "GetState") error = "UnknownOperation";
            Post(error == "" ? "Response" : "OperationRejected", id, error);
        }

        void Update()
        {
            if (!ready) return;
            if (inside) Walk();
            else
            {
                if (viewer.aspect != lastAspect) Fit();
                Drag(Input.mousePosition, Input.GetMouseButtonDown(0), Input.GetMouseButton(0));
            }

            if (!sampling) return;
            double now = Time.realtimeSinceStartupAsDouble;
            int bucket = (int)Math.Min(intervals.Length - 1, Math.Ceiling((now - lastFrame) * 10000));
            intervals[bucket]++;
            frames++;
            lastFrame = now;
            if (now - sampleStart < 10) return;
            sampling = false;
            int rank = (int)Math.Ceiling(frames * .95);
            int bin = 0;
            while (rank > intervals[bin]) rank -= intervals[bin++];
            Post("Measured", fps: (float)(frames / (now - sampleStart)), p95: bin / 10f);
        }

        void Fit()
        {
            lastAspect = viewer.aspect;
            viewer.orthographicSize = Mathf.Max(5.25f, 5.5f / lastAspect);
        }

        void SetView(bool fps)
        {
            inside = fps;
            wasLocked = false;
            Cursor.lockState = CursorLockMode.None;
            viewer.orthographic = !fps;
            viewer.backgroundColor = fps ? new Color(.78f, .89f, .96f) : new Color(.937f, .94f, .91f);
            foreach (var wall in cutaway) wall.SetActive(fps);
            if (fps)
            {
                yaw = 0;
                pitch = 8;
                viewer.transform.SetPositionAndRotation(new Vector3(0, RoomLayout.Eye, -1.5f),
                    Quaternion.Euler(pitch, yaw, 0));
            }
            else
            {
                Fit();
                var rotation = Quaternion.Euler(54, 22, 0);
                viewer.transform.SetPositionAndRotation(Vector3.up * .8f + rotation * Vector3.back * 14, rotation);
            }
        }

        void Walk()
        {
            bool locked = Cursor.lockState == CursorLockMode.Locked;
            if (Input.GetKeyDown(KeyCode.Escape) || (wasLocked && !locked))
            {
                StopWalking();
                return;
            }
            if (!locked)
            {
                if (Input.GetMouseButtonDown(0) && viewer.pixelRect.Contains(Input.mousePosition))
                    Cursor.lockState = CursorLockMode.Locked;
                return;
            }
            wasLocked = true;
            int dx = (Input.GetKey(KeyCode.D) ? 1 : 0) - (Input.GetKey(KeyCode.A) ? 1 : 0);
            int dz = (Input.GetKey(KeyCode.W) ? 1 : 0) - (Input.GetKey(KeyCode.S) ? 1 : 0);
            Step(dx, dz, Input.GetAxisRaw("Mouse X"), Input.GetAxisRaw("Mouse Y"), Time.deltaTime);
        }

        internal void Step(int dx, int dz, float mouseX, float mouseY, float seconds)
        {
            if (!inside) return;
            yaw += mouseX * 2f;
            pitch = Mathf.Clamp(pitch - mouseY * 2f, -80, 80);
            var delta = Quaternion.Euler(0, yaw, 0) * new Vector3(dx, 0, dz).normalized;
            var p = viewer.transform.position + delta * (1.4f * seconds);
            p.x = RoomLayout.Constrain(p.x, RoomLayout.HalfWidth, RoomLayout.Radius);
            p.z = RoomLayout.Constrain(p.z, RoomLayout.HalfDepth, RoomLayout.Radius);
            viewer.transform.SetPositionAndRotation(p, Quaternion.Euler(pitch, yaw, 0));
        }

        void StopWalking()
        {
            CancelSample();
            SetView(false);
            Post("ViewChanged");
        }

        void CancelSample()
        {
            if (!sampling) return;
            sampling = false;
            Post("Cancelled");
        }

        internal void Drag(Vector3 pointer, bool down, bool held)
        {
            if (inside) return;
            var ray = viewer.ScreenPointToRay(pointer);
            if (!new Plane(Vector3.up, 0).Raycast(ray, out float distance)) return;
            var point = ray.GetPoint(distance);
            if (down && viewer.pixelRect.Contains(pointer))
            {
                float closest = float.PositiveInfinity;
                selected = -1;
                for (int i = 0; i < pieces.Length; ++i)
                {
                    var p = pieces[i];
                    var bounds = new Bounds(new Vector3(p.X, p.Height / 2, p.Z),
                        new Vector3(p.Width, p.Height, p.Depth));
                    if (bounds.IntersectRay(ray, out float hit) && hit < closest)
                    {
                        closest = hit;
                        selected = i;
                    }
                }
                dragging = selected;
                if (dragging >= 0) offset = furniture[dragging].position - point;
                Post("SelectionChanged");
            }
            if (dragging < 0) return;
            Piece preview = pieces[dragging];
            preview.Move(point.x + offset.x, point.z + offset.z);
            furniture[dragging].position = new Vector3(preview.X, 0, preview.Z);
            if (held) return;
            var old = pieces[dragging];
            pieces[dragging] = preview;
            dragging = -1;
            if (Mathf.Abs(old.X - preview.X) + Mathf.Abs(old.Z - preview.Z) > 0)
            {
                version++;
                Post("StateChanged");
            }
        }

        void OnApplicationFocus(bool focused)
        {
            if (focused || !ready) return;
            CancelSample();
            if (inside && wasLocked) StopWalking();
            if (dragging < 0) return;
            var p = pieces[dragging];
            furniture[dragging].position = new Vector3(p.X, 0, p.Z);
            dragging = -1;
        }
    }
}
