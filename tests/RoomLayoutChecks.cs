using System;
using Roomly.Poc;

public static class RoomLayoutChecks
{
    static void Check(bool condition, string name)
    {
        if (!condition) throw new Exception(name);
    }

    public static string Run()
    {
        Piece[] items = RoomLayout.Create();
        Check(items.Length == 30, "count");
        for (int i = 0; i < items.Length; ++i)
        {
            Piece p = items[i];
            Check(p.Id == i + 1 && p.Width > 0 && p.Height > 0 && p.Depth > 0, "id/size");
            p.Move(p.X, p.Z);
            Check(p.X == items[i].X && p.Z == items[i].Z, "initial bounds");
            for (int j = 0; j < i; ++j)
            {
                Piece other = items[j];
                Check(Math.Abs(p.X - other.X) >= (p.Width + other.Width) / 2 ||
                      Math.Abs(p.Z - other.Z) >= (p.Depth + other.Depth) / 2, "initial overlap");
            }
            foreach (int sx in new int[] { -1, 1 })
                foreach (int sz in new int[] { -1, 1 })
                {
                    p.Move(sx * 10000, sz * 10000);
                    Check(p.X == sx * (4 - p.Width / 2) && p.Z == sz * (3 - p.Depth / 2), "fast drag");
                }
            p.Move(.3f, -.7f);
            Check(p.X == .3f && p.Z == -.7f, "furniture overlap allowed");
            try { p.Move(.5f, float.NaN); throw new Exception("NaN accepted"); }
            catch (ArgumentOutOfRangeException) { Check(p.X == .3f && p.Z == -.7f, "partial commit"); }
        }
        Check(RoomLayout.Constrain(30, 3, RoomLayout.Radius) == 3 - RoomLayout.Radius, "window");
        Check(RoomLayout.Constrain(-30, 4, RoomLayout.Radius) == -4 + RoomLayout.Radius, "west wall");
        return "PASS: 30 items, spawn bounds and separation, 120 corner drags, overlap, invalid moves, walking limits";
    }
}
