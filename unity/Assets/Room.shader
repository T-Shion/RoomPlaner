Shader "Roomly/PoC"
{
    Properties { _Color ("Color", Color) = (1,1,1,1) }
    SubShader
    {
        Pass
        {
            CGPROGRAM
            #pragma vertex vert
            #pragma fragment frag
            #include "UnityCG.cginc"
            fixed4 _Color;
            struct Out { float4 pos : SV_POSITION; fixed3 color : COLOR; };
            Out vert(appdata_base v)
            {
                Out o;
                o.pos = UnityObjectToClipPos(v.vertex);
                float3 n = UnityObjectToWorldNormal(v.normal);
                float ambient = 0.86 + dot(n, float3(-0.09, 0.14, 0.065));
                o.color = _Color.rgb * (ambient + 0.05 * v.vertex.y);
                return o;
            }
            fixed4 frag(Out i) : SV_Target { return fixed4(i.color, 1); }
            ENDCG
        }
    }
}
