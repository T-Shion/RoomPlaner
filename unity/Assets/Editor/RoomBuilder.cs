using System.Collections.Generic;
using UnityEditor;
using UnityEngine;

namespace Roomly.Poc
{
    // Bake the test geometry into the scene. Only the two near walls are cut away.
    internal sealed class RoomBuilder
    {
        const string Wood = "C59669", LightWood = "E4C095", Oak = "AB7754",
                     Linen = "FFF4DD", Sage = "90B29A", Charcoal = "486353";

        readonly Dictionary<string, Material> materials = new Dictionary<string, Material>();
        readonly Mesh cube;
        readonly Shader shader;

        public RoomBuilder()
        {
            var primitive = GameObject.CreatePrimitive(PrimitiveType.Cube);
            cube = primitive.GetComponent<MeshFilter>().sharedMesh;
            Object.DestroyImmediate(primitive);
            shader = AssetDatabase.LoadAssetAtPath<Shader>("Assets/Room.shader");
            if (!cube || !shader) throw new System.InvalidOperationException("Missing cube mesh or shader");
        }

        GameObject Box(Transform parent, string color, float x, float y, float z, float w, float h, float d)
        {
            if (!materials.TryGetValue(color, out var material))
            {
                string path = "Assets/PocGenerated/" + color + ".mat";
                material = AssetDatabase.LoadAssetAtPath<Material>(path);
                if (!material)
                {
                    material = new Material(shader);
                    AssetDatabase.CreateAsset(material, path);
                }
                material.shader = shader;
                ColorUtility.TryParseHtmlString("#" + color, out var tint);
                material.color = tint;
                EditorUtility.SetDirty(material);
                materials.Add(color, material);
            }
            var block = new GameObject("Panel");
            block.transform.SetParent(parent, false);
            block.transform.localPosition = new Vector3(x, y, z);
            block.transform.localScale = new Vector3(w, h, d);
            block.AddComponent<MeshFilter>().sharedMesh = cube;
            block.AddComponent<MeshRenderer>().sharedMaterial = material;
            return block;
        }

        public GameObject[] Shell()
        {
            Transform shell = new GameObject("Room").transform;
            for (int row = 0; row < 24; ++row)
                Box(shell, row % 3 == 0 ? "EACDAA" : "F2D8BA", 0, -.05f, -2.875f + .25f * row, 8, .1f, .25f);

            // North wall with an opening from y=.85 to 2.15. Interior faces at ±4 and ±3.
            const string wall = "FFF7E9";
            Box(shell, wall, -2.9f, 1.2f, 3.05f, 2.2f, 2.4f, .1f);
            Box(shell, wall, 2.9f, 1.2f, 3.05f, 2.2f, 2.4f, .1f);
            Box(shell, wall, 0, .425f, 3.05f, 3.6f, .85f, .1f);
            Box(shell, wall, 0, 2.275f, 3.05f, 3.6f, .25f, .1f);
            Box(shell, LightWood, 0, .85f, 3, 3.65f, .06f, .22f);
            Box(shell, Linen, 0, 2.12f, 3.04f, 3.6f, .06f, .1f);
            foreach (float x in new[] { -1.77f, 0, 1.77f })
                Box(shell, Linen, x, 1.48f, 3.04f, .06f, 1.22f, .1f);
            Box(shell, "E2EBDC", 4.05f, 1.2f, 0, .1f, 2.4f, 6.2f);
            return new[] {
                Box(shell, wall, -4.05f, 1.2f, 0, .1f, 2.4f, 6.2f),
                Box(shell, wall, 0, 1.2f, -3.05f, 8, 2.4f, .1f)
            };
        }

        public Transform Furniture(Piece item)
        {
            var root = new GameObject(item.Kind + " " + item.Id).transform;
            root.position = new Vector3(item.X, 0, item.Z);
            float w = item.Width, d = item.Depth, h = item.Height;
            Box(root, "C9AA8C", 0, .002f, 0, w, .004f, d);
            switch (item.Kind)
            {
                case Kind.Sofa:
                    Box(root, Charcoal, 0, .16f, 0, w * .94f, .25f, d * .92f);
                    Box(root, Sage, 0, .36f, 0, w, .22f, d);
                    Box(root, Sage, 0, .61f, d * .38f, w, (h - .61f) * 2, d * .24f);
                    foreach (int side in new[] { -1, 1 })
                        Box(root, Sage, side * (w / 2 - .07f), .5f, 0, .14f, .26f, d);
                    Box(root, "F6D395", w * -.22f, .61f, .1f, .3f, .29f, .17f);
                    break;
                case Kind.Table:
                case Kind.Chair:
                    float top = item.Kind == Kind.Table ? h : .45f;
                    Box(root, item.Kind == Kind.Table ? LightWood : Sage, 0, top - .04f, 0, w, .08f, d);
                    foreach (int a in new[] { -1, 1 })
                        foreach (int b in new[] { -1, 1 })
                            Box(root, Oak, a * (w / 2 - .06f), top / 2, b * (d / 2 - .06f), .055f, top - .01f, .055f);
                    if (item.Kind == Kind.Chair)
                        Box(root, Wood, 0, (top + h) / 2, (item.Z > 1.5f ? 1 : -1) * (d / 2 - .04f),
                            w, h - top, .08f);
                    break;
                case Kind.Cabinet:
                case Kind.Shelf:
                    Box(root, Wood, 0, h / 2, .015f, w, h, d - .03f);
                    int rows = item.Kind == Kind.Shelf ? 4 : 2;
                    for (int i = 0; i < rows; i++)
                    {
                        Box(root, rows == 4 ? Oak : LightWood, 0, (i + .5f) * h / rows, -.5f * d + .02f,
                            w - .06f, h / rows - .055f, .02f);
                        if (rows == 4)
                            Box(root, i % 2 == 0 ? Sage : Linen, -.1f, (i + .35f) * h / rows, -.5f * d + .01f,
                                w * .41f, h / rows * .51f, .02f);
                    }
                    break;
                case Kind.Bed:
                    Box(root, Wood, 0, .15f, 0, w, .3f, d);
                    Box(root, Linen, 0, .43f, 0, w, .26f, d);
                    Box(root, "AECAC4", 0, .575f, d * .15f, w, .08f, d * .7f);
                    foreach (int side in new[] { -1, 1 })
                        Box(root, "FFFEF6", side * w / 4, .61f, -d * .36f, w * .39f, .1f, .38f);
                    break;
                case Kind.Plant:
                    Box(root, "DB9473", 0, h * .16f, 0, w * .66f, h * .32f, d * .66f);
                    Box(root, Oak, 0, h * .48f, 0, .06f, h * .4f, .06f);
                    Box(root, Charcoal, 0, h * .71f, 0, w, h * .32f, d);
                    Box(root, Sage, -.05f, h * .9f, .02f, w * .67f, h * .2f, d * .68f);
                    break;
            }
            return root;
        }
    }
}
