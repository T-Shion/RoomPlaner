using System;

namespace Roomly.Poc
{
    // Only the rectangular, unrotated test fixture. All distances are in metres.
    public static class RoomLayout
    {
        public const float HalfWidth = 4f, HalfDepth = 3f, Eye = 1.6f, Radius = .18f;
        public const int Count = 30;

        public static float Constrain(float value, float limit, float halfSize)
        {
            if (halfSize < 0 || halfSize > limit || float.IsNaN(value) || float.IsInfinity(value))
                throw new ArgumentOutOfRangeException();
            return Math.Max(halfSize - limit, Math.Min(value, limit - halfSize));
        }

        public static Piece[] Create()
        {
            var items = new Piece[Count];
            int next = 0;
            Action<Kind,float,float,float,float,float> place = (kind,x,z,w,d,h) =>
            {
                items[next] = new Piece { Id = next + 1, Kind = kind, X = x, Z = z,
                                          Width = w, Depth = d, Height = h };
                ++next;
            };

            // Living area and window seat
            place(Kind.Sofa, -1.9f, 1.87f, 2.15f, .85f, .85f);
            place(Kind.Table, -1.9f, .63f, 1.2f, .58f, .39f);
            place(Kind.Sofa, -3.33f, .68f, .82f, .80f, .84f);
            place(Kind.Shelf, -3.42f, 2.56f, .92f, .44f, 1.82f);
            place(Kind.Plant, -.37f, 2.51f, .54f, .54f, 1.29f);
            place(Kind.Table, -.37f, 1.74f, .45f, .45f, .5f);
            place(Kind.Cabinet, -3.64f, -.43f, .55f, .84f, .78f);

            // Dining area
            place(Kind.Table, 1.84f, 1.57f, 1.75f, .86f, .75f);
            foreach (float x in new[] { 1.36f, 2.32f })
            {
                place(Kind.Chair, x, 2.4f, .48f, .48f, .85f);
                place(Kind.Chair, x, .74f, .48f, .48f, .85f);
            }
            place(Kind.Shelf, 3.56f, 2.46f, .7f, .52f, 1.95f);
            place(Kind.Cabinet, 3.59f, 1.23f, .55f, 1.32f, .98f);
            place(Kind.Plant, 3.56f, .16f, .5f, .5f, .9f);

            // Desk and bedroom
            place(Kind.Table, -2.43f, -2.39f, 1.68f, .75f, .73f);
            place(Kind.Chair, -2.43f, -1.57f, .54f, .53f, .92f);
            place(Kind.Plant, -3.63f, -2.59f, .51f, .51f, 1.48f);
            place(Kind.Cabinet, -3.65f, -1.45f, .51f, .65f, .63f);
            place(Kind.Shelf, -1.08f, -2.61f, .76f, .53f, 1.46f);
            place(Kind.Cabinet, -.29f, -2.62f, .66f, .5f, .73f);
            place(Kind.Bed, 2.52f, -1.76f, 1.57f, 2.1f, .66f);
            place(Kind.Cabinet, 1.32f, -2.48f, .55f, .55f, .53f);
            place(Kind.Cabinet, 3.66f, -2.48f, .52f, .55f, .53f);
            place(Kind.Plant, 3.63f, -1.07f, .5f, .5f, 1.19f);

            // A pair of stools, two low units and a bedside bench
            place(Kind.Table, -.59f, -.98f, .44f, .44f, .44f);
            place(Kind.Table, -1.25f, -.98f, .44f, .44f, .44f);
            place(Kind.Cabinet, .65f, -1.45f, .55f, .56f, .75f);
            place(Kind.Cabinet, .65f, -.82f, .55f, .56f, .75f);
            place(Kind.Table, 2.53f, -.32f, 1.35f, .43f, .42f);
            if (next != Count) throw new InvalidOperationException("Unexpected furniture count");
            return items;
        }
    }

    public enum Kind { Sofa, Table, Chair, Cabinet, Shelf, Bed, Plant }

    public struct Piece
    {
        public int Id;
        public Kind Kind;
        public float X, Z, Width, Depth, Height;

        public void Move(float x, float z)
        {
            float nextX = RoomLayout.Constrain(x, RoomLayout.HalfWidth, Width / 2);
            float nextZ = RoomLayout.Constrain(z, RoomLayout.HalfDepth, Depth / 2);
            X = nextX;
            Z = nextZ;
        }
    }
}
