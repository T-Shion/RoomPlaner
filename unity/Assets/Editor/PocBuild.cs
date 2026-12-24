using System;
using System.IO;
using UnityEditor;
using UnityEditor.Build;
using UnityEditor.Build.Reporting;
using UnityEditor.SceneManagement;
using UnityEngine;

namespace Roomly.Poc
{
    public static class PocBuild
    {
        const string ScenePath = "Assets/PocGenerated/Room.unity";

        [MenuItem("Roomly/Generate PoC scene")]
        public static void Generate()
        {
            if (!Application.isBatchMode && !EditorSceneManager.SaveCurrentModifiedScenesIfUserWantsTo())
                return;
            var scene = EditorSceneManager.NewScene(NewSceneSetup.EmptyScene, NewSceneMode.Single);
            if (!AssetDatabase.IsValidFolder("Assets/PocGenerated"))
                AssetDatabase.CreateFolder("Assets", "PocGenerated");
            var bridge = new GameObject("PocBridge").AddComponent<PocBridge>();
            bridge.viewer = new GameObject("Camera").AddComponent<Camera>();
            bridge.viewer.clearFlags = CameraClearFlags.SolidColor;
            bridge.viewer.nearClipPlane = .04f;
            bridge.viewer.farClipPlane = 40;
            bridge.viewer.fieldOfView = 67;
            bridge.viewer.allowHDR = false;
            bridge.viewer.allowMSAA = false;
            var builder = new RoomBuilder();
            bridge.cutaway = builder.Shell();
            bridge.furniture = Array.ConvertAll(RoomLayout.Create(), builder.Furniture);
            if (!EditorSceneManager.SaveScene(scene, ScenePath))
                throw new IOException("Failed to generate PoC scene");
            AssetDatabase.SaveAssets();
        }

        [Serializable]
        class Manifest
        {
            public string version = Application.unityVersion;
            public string build = Guid.NewGuid().ToString("N");
            public string compression = "br";
            public string stripping = "Medium";
        }

        public static void Web()
        {
            if (EditorUserBuildSettings.activeBuildTarget != BuildTarget.WebGL ||
                !BuildPipeline.IsBuildTargetSupported(BuildTargetGroup.WebGL, BuildTarget.WebGL))
                throw new InvalidOperationException("Install Web Build Support and use -buildTarget WebGL.");
#if !ENABLE_LEGACY_INPUT_MANAGER
            throw new InvalidOperationException("Enable Input Manager (Old) in Active Input Handling.");
#else
            Generate();
            PlayerSettings.productName = "Roomly PoC";
            PlayerSettings.WebGL.compressionFormat = WebGLCompressionFormat.Brotli;
            PlayerSettings.WebGL.decompressionFallback = false;
            PlayerSettings.WebGL.nameFilesAsHashes = false;
            PlayerSettings.WebGL.dataCaching = false; // use only HTTP cache for the cold/warm comparison
            PlayerSettings.SetManagedStrippingLevel(NamedBuildTarget.WebGL, ManagedStrippingLevel.Medium);
            const string output = "Builds/Poc";
            var report = BuildPipeline.BuildPlayer(new BuildPlayerOptions
            {
                scenes = new[] { ScenePath },
                locationPathName = output,
                target = BuildTarget.WebGL,
                options = BuildOptions.None
            });
            if (report.summary.result != BuildResult.Succeeded)
                throw new Exception("Unity Web build failed: " + report.summary.result);

            string target = Path.GetFullPath(Path.Combine(Application.dataPath, "../../web/public/unity"));
            Directory.CreateDirectory(target);
            foreach (string suffix in new[] { "loader.js", "framework.js.br", "wasm.br", "data.br" })
            {
                string file = "Poc." + suffix;
                File.Copy(Path.Combine(output, "Build", file), Path.Combine(target, file), true);
            }
            File.WriteAllText(Path.Combine(target, "manifest.json"), JsonUtility.ToJson(new Manifest()));
#endif
        }
    }
}
