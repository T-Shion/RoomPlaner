using System;
using System.IO;
using UnityEditor;
using UnityEngine;

namespace Roomly.Poc
{
    // Batch-only play mode checks. The two render captures never ship in the player.
    public static class PocSmoke
    {
        const string Pending = "Roomly.PocSmoke.Pending";
        static double deadline, started;
        static string last = "";
        static bool ready, measuring;

        public static void Run()
        {
            if (!Application.isBatchMode) throw new InvalidOperationException("Use -batchmode");
            PocBuild.Generate();
            SessionState.SetBool(Pending, true);
            Resume();
            EditorApplication.EnterPlaymode();
        }

        [InitializeOnLoadMethod]
        static void Resume()
        {
            if (!SessionState.GetBool(Pending, false)) return;
            deadline = EditorApplication.timeSinceStartup + 90;
            Application.logMessageReceived += OnMessage;
            EditorApplication.update += CheckScene;
        }

        static void OnMessage(string line, string stack, LogType kind)
        {
            if (!line.StartsWith("{") || !line.Contains("\"stateVersion\"")) return;
            last = line;
            if (line.Contains("\"type\":\"Ready\"")) ready = true;
        }

        static void Require(bool test, string reason)
        {
            if (!test) throw new InvalidOperationException(reason + " / " + last);
        }

        static void CheckScene()
        {
            if (!ready && EditorApplication.timeSinceStartup < deadline) return;
            if (measuring && !last.Contains("\"type\":\"Measured\"") && EditorApplication.timeSinceStartup < deadline) return;
            SessionState.EraseBool(Pending);
            EditorApplication.update -= CheckScene;
            try
            {
                Require(ready && EditorApplication.isPlaying, "No Ready in Play Mode");
                var bridge = GameObject.Find("PocBridge").GetComponent<PocBridge>();
                if (measuring)
                {
                    Require(last.Contains("\"type\":\"Measured\"") && !last.Contains("\"fps\":0."), "Missing FPS report");
                    Require(Time.realtimeSinceStartupAsDouble - started >= 10, "Early FPS report");
                    Debug.Log("POC_SMOKE_PASS: startup, rendering, selection, drag, state, rejection, views, walk, look, window, sampling");
                    EditorApplication.Exit(0);
                    return;
                }
                var camera = bridge.viewer;
                Require(camera.orthographic && bridge.furniture.Length == 30 && last.Contains("\"count\":30"), "Startup");
                foreach (var root in bridge.gameObject.scene.GetRootGameObjects())
                    foreach (var renderer in root.GetComponentsInChildren<MeshRenderer>(true))
                        Require(renderer.sharedMaterial.shader.isSupported, "Shader unsupported");
                Capture(camera, "overview");
                bridge.Receive("{\"requestId\":\"s1\",\"type\":\"GetState\",\"payload\":{}}");
                Require(last.Contains("\"requestId\":\"s1\"") && last.Contains("\"ok\":true"), "GetState");
                SetView(bridge, "fps");
                Capture(camera, "inside");
                SetView(bridge, "overview");

                var sofa = bridge.furniture[0];
                var origin = camera.WorldToScreenPoint(sofa.position + .4f * Vector3.up);
                var outside = camera.WorldToScreenPoint(new Vector3(100, .4f, 100));
                bridge.Drag(origin, true, true);
                Require(last.Contains("\"id\":1"), "Pick sofa");
                bridge.Drag(outside, false, true);
                Require(last.Contains("\"type\":\"SelectionChanged\""), "Unexpected preview message");
                bridge.Drag(outside, false, false);
                Require(last.Contains("\"stateVersion\":1") && last.Contains("\"type\":\"StateChanged\""), "Commit");
                Require(Vector3.Distance(sofa.position, new Vector3(2.925f, 0, 2.575f)) < .001f, "Drag limits");

                SetView(bridge, "unknown");
                Require(last.Contains("InvalidView") && camera.orthographic && last.Contains("\"stateVersion\":1"), "Rejection");
                SetView(bridge, "fps");
                Require(!camera.orthographic && bridge.cutaway[0].activeSelf && last.Contains("\"view\":\"fps\""), "FPS");
                string before = last;
                bridge.Drag(camera.WorldToScreenPoint(sofa.position), true, true);
                Require(last == before, "Edit during walk");
                for (int i = 0; i < 240; i++) bridge.Step(0, 1, 0, 0, 1f / 60);
                Require(Mathf.Abs(camera.transform.position.z - 2.82f) < .001f, "Window boundary");
                bridge.Step(0, 1, 45, 2, 5);
                Require(Mathf.Abs(camera.transform.position.x - 3.82f) < .001f, "Look / east boundary");
                SetView(bridge, "overview");
                Require(camera.orthographic && !bridge.cutaway[0].activeSelf && last.Contains("\"stateVersion\":1"), "Return");
                started = Time.realtimeSinceStartupAsDouble;
                bridge.Receive("{\"requestId\":\"m\",\"type\":\"Measure\",\"payload\":{}}");
                Require(last.Contains("\"ok\":true"), "Measure");
                measuring = true;
                deadline = EditorApplication.timeSinceStartup + 25;
                EditorApplication.update += CheckScene;
                return;
            }
            catch (Exception e) { Debug.LogException(e); }
            Application.logMessageReceived -= OnMessage;
            EditorApplication.Exit(1);
        }

        static void SetView(PocBridge bridge, string view)
        {
            bridge.Receive("{\"requestId\":\"v\",\"type\":\"SetView\",\"payload\":{\"view\":\"" + view + "\"}}");
        }

        static void Capture(Camera camera, string name)
        {
            var old = RenderTexture.active;
            var target = RenderTexture.GetTemporary(1200, 750, 24);
            var pixels = new Texture2D(target.width, target.height, TextureFormat.RGB24, false);
            try
            {
                camera.targetTexture = target;
                camera.Render();
                RenderTexture.active = target;
                pixels.ReadPixels(new Rect(0, 0, target.width, target.height), 0, 0);
                File.WriteAllBytes("Logs/" + name + ".png", pixels.EncodeToPNG());
            }
            finally
            {
                RenderTexture.active = old;
                camera.targetTexture = null;
                RenderTexture.ReleaseTemporary(target);
                UnityEngine.Object.Destroy(pixels);
            }
        }
    }
}
